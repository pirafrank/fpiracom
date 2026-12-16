require "open-uri"
require "json"

module Jekyll

  # convert tweet url to embedding html
  class LazyTweetEmbedding
    DATA_FILE = File.expand_path("../_data/tweets.json", __dir__)

    def self.cached_tweets
      @cached_tweets ||= if File.file?(DATA_FILE)
        JSON.parse(File.read(DATA_FILE))
      else
        {}
      end
    end

    def self.local_write_allowed?
      !ENV["CI"] && ENV["JEKYLL_ENV"] != "production"
    end

    def self.cache_tweet(id, html, force: false)
      cached_tweets[id.to_s] = html
      return unless force || local_write_allowed?

      File.write(DATA_FILE, JSON.pretty_generate(cached_tweets) + "\n")
    end

    def get_html(id)
      cached = self.class.cached_tweets[id.to_s]
      return cached if cached

      url = "https://publish.twitter.com/oembed?url=https://x.com/i/status/#{id}"
      html = JSON.parse(URI.open(url).read, { :symbolize_names => true })[:html]
      self.class.cache_tweet(id, html) if html && !html.empty?
      html
    rescue StandardError => e
      Jekyll.logger.warn "LazyTweetEmbedding:", "Failed to fetch tweet #{id} (#{e.message}), using fallback link"
      "<blockquote class=\"twitter-tweet\"><a href=\"https://x.com/i/status/#{id}\">https://x.com/i/status/#{id}</a></blockquote>\n"
    end

    def convert(line)
      r = /^https?:\/\/(?:twitter|x)\.com\/[a-zA-Z0-9_]+\/status(?:es)?\/([0-9]+)\/?$/
      r =~ line ? get_html($~[1]) : line
    end

    def embed(content)
      content.lines.collect {|line| convert(line) }.join
    end
  end

  # for markdown, extend oroginal parser's convert method
  module Converters
    class Markdown < Converter
      alias_method :parser_converter, :convert

      def convert(content)
        parser_converter(Jekyll::LazyTweetEmbedding.new.embed(content))
      end
    end
  end

  # for html, extend converter as a plugin
  class EmbeddingTweetIntoHTML < Converter
    safe true
    priority :low

    def matches(ext)
      ext =~ /^\.html$/i
    end

    def output_ext(ext)
      ".html"
    end

    def convert(content)
      Jekyll::LazyTweetEmbedding.new.embed(content)
    end
  end

end
