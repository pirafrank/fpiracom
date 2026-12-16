require "cgi"
require "json"
require "open-uri"

module Jekyll
  # Cached replacement for jekyll-gist's {% gist %} tag.
  # Reads raw gist content from _data/gists.json to avoid network calls on
  # cold starts and CI builds, falling back to the GitHub Gist API when an ID
  # is not yet cached.
  class CachedGistTag < Liquid::Tag
    DATA_FILE = File.expand_path("../_data/gists.json", __dir__)

    def self.cached_gists
      @cached_gists ||= if File.file?(DATA_FILE)
        JSON.parse(File.read(DATA_FILE))
      else
        {}
      end
    end

    def self.local_write_allowed?
      !ENV["CI"] && ENV["JEKYLL_ENV"] != "production"
    end

    def self.cache_gist(gist_id, files, force: false)
      cached_gists[gist_id.to_s] = files
      return unless force || local_write_allowed?

      File.write(DATA_FILE, JSON.pretty_generate(cached_gists) + "\n")
    end

    def initialize(tag_name, text, tokens)
      super
      @text = text.strip
    end

    def render(context)
      gist_id, filename = parse_params(context)
      return "" if gist_id.nil? || gist_id.empty?

      script_tag = gist_script_tag(gist_id, filename)
      site = context.registers[:site]
      noscript_enabled = site&.config&.dig("gist", "noscript") != false
      return script_tag unless noscript_enabled

      raw_code = fetch_raw_code(gist_id, filename)
      return script_tag if raw_code.nil? || raw_code.empty?

      "#{script_tag}<noscript><pre>#{CGI.escapeHTML(raw_code)}</pre></noscript>"
    end

    private

    def parse_params(context)
      parts = @text.split(/\s+/, 2)
      raw_id = resolve_var(context, parts[0])
      gist_id = raw_id&.split("/")&.last
      filename = parts[1] ? resolve_var(context, parts[1]) : nil
      [gist_id, filename]
    end

    def resolve_var(context, token)
      return nil if token.nil? || token.empty?
      return token[1..-2] if (token.start_with?("'") && token.end_with?("'")) ||
                             (token.start_with?('"') && token.end_with?('"'))

      context[token] || token
    end

    def gist_script_tag(gist_id, filename)
      src = "https://gist.github.com/#{gist_id}.js"
      src += "?file=#{CGI.escape(filename)}" if filename && !filename.empty?
      "<script src=\"#{src}\"> </script>"
    end

    def fetch_raw_code(gist_id, filename)
      files = self.class.cached_gists[gist_id]
      if files.nil?
        files = fetch_from_api(gist_id)
        self.class.cache_gist(gist_id, files) if files.is_a?(Hash) && !files.empty?
      end
      return nil unless files.is_a?(Hash) && !files.empty?

      filename && !filename.empty? ? files[filename] : files.values.first
    end

    def fetch_from_api(gist_id)
      url = "https://api.github.com/gists/#{gist_id}"
      resp = JSON.parse(URI.open(url, "User-Agent" => "fpiracom-jekyll").read)
      files = resp["files"]
      files.is_a?(Hash) ? files.transform_values { |v| v["content"] } : nil
    rescue StandardError => e
      Jekyll.logger.warn "CachedGistTag:", "Failed to fetch gist #{gist_id} (#{e.message}), skipping noscript fallback"
      nil
    end
  end
end

Liquid::Template.register_tag("gist", Jekyll::CachedGistTag)
