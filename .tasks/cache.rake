namespace :cache do
  def ensure_plugin_stubs
    unless defined?(Liquid::Tag)
      Object.const_set(:Liquid, Module.new) unless defined?(Liquid)
      Liquid.const_set(:Tag, Class.new { def initialize(*); end })
      Liquid.const_set(:Template, Module.new { def self.register_tag(*); end })
    end

    unless defined?(Jekyll)
      Object.const_set(:Jekyll, Module.new)
      Jekyll.const_set(:Converter, Class.new do
        def self.safe(*); end
        def self.priority(*); end
        def convert(content); content; end
      end)
      def Jekyll.logger
        @logger ||= Object.new.tap { |o| def o.warn(tag, msg); warn("#{tag} #{msg}"); end }
      end
    end
  end

  def markdown_source_files
    Dir.glob("{_posts,_drafts}/**/*.{md,markdown,html}")
  end

  desc "Cache standalone tweet embeds from _posts and _drafts into _data/tweets.json"
  task :tweets do
    ensure_plugin_stubs
    require_relative "../_plugins/lazy_tweet_embedding"

    regex = /^https?:\/\/(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status(?:es)?\/([0-9]+)\/?$/
    ids = markdown_source_files.flat_map do |file|
      File.readlines(file).filter_map { |line| line.match(regex)&.captures&.first }
    end.uniq

    embedder = Jekyll::LazyTweetEmbedding.new
    cached = Jekyll::LazyTweetEmbedding.cached_tweets
    missing = ids.reject { |id| cached.key?(id) }

    if missing.empty?
      puts "All #{ids.size} tweet(s) already cached in _data/tweets.json."
    else
      missing.each do |id|
        puts "Fetching tweet #{id}..."
        embedder.get_html(id)
      end
    end
  end

  desc "Cache GitHub gists from _posts and _drafts into _data/gists.json"
  task :gists do
    ensure_plugin_stubs
    require_relative "../_plugins/cached_gist"

    regex = /\{%\s*gist\s+([^\s%]+)(?:\s+([^\s%]+))?\s*%\}/
    ids = markdown_source_files.flat_map do |file|
      File.read(file).scan(regex).map { |raw_id, _| raw_id.split("/").last }
    end.uniq

    tag = Jekyll::CachedGistTag.new("gist", "", nil)
    cached = Jekyll::CachedGistTag.cached_gists
    missing = ids.reject { |id| cached.key?(id) }

    if missing.empty?
      puts "All #{ids.size} gist(s) already cached in _data/gists.json."
    else
      missing.each do |id|
        puts "Fetching gist #{id}..."
        files = tag.send(:fetch_from_api, id)
        Jekyll::CachedGistTag.cache_gist(id, files, force: true) if files.is_a?(Hash) && !files.empty?
      end
    end
  end

  desc "Cache both tweet embeds and gists into _data/"
  task :embeds => [:tweets, :gists]
end
