require 'fileutils'
require 'yaml'

module Jekyll
  module MarkdownAlternates
    extend self

    def clean_url(site, url)
      base = "#{site.config['url']}#{site.config['baseurl']}"
      path = url.sub(%r{index\.html$}, '')
      path = path.chomp('/') if path.length > 1
      "#{base}#{path}"
    end

    def render_post_markdown(post, site)
      canonical = clean_url(site, post.url)
      description = post.data['description']
      description = description.to_s.strip.gsub(/\s+/, ' ') unless description.nil?

      meta = {
        'title' => post.data['title'].to_s,
        'url' => canonical,
        'published' => post.date.strftime('%Y-%m-%d'),
      }
      if post.data['has_updates'] && post.data['last_modified_at']
        meta['updated'] = post.data['last_modified_at'].strftime('%Y-%m-%d')
      end
      meta['categories'] = post.data['categories'] if post.data['categories'] && !post.data['categories'].empty?
      meta['tags'] = post.data['tags'] if post.data['tags'] && !post.data['tags'].empty?
      meta['description'] = description if description && !description.empty?

      out = +""
      out << YAML.dump(meta).strip << "\n---\n\n"
      out << "# #{post.data['title']}\n\n"
      out << "> #{post.data['subtitle']}\n\n" if post.data['subtitle'] && !post.data['subtitle'].to_s.strip.empty?

      if description && !description.empty?
        out << "## Summary\n\n#{description}\n\n"
      end

      updates = post.data['updates']
      if updates.is_a?(Array) && !updates.empty?
        out << "## Updates\n\n"
        updates.each do |u|
          udate = u['date'].respond_to?(:strftime) ? u['date'].strftime('%Y-%m-%d') : u['date'].to_s
          out << "- **#{udate}:** #{u['content'].to_s.strip}\n"
        end
        out << "\n"
      end

      body = (post.data['raw_markdown'] || post.content).to_s.strip
      out << body << "\n"

      faqs = post.data['faq']
      if faqs.is_a?(Array) && !faqs.empty?
        out << "\n## FAQ\n\n"
        faqs.each do |item|
          q = item['q'] || item['question']
          a = item['a'] || item['answer']
          next unless q && a
          out << "### #{q.to_s.strip}\n\n#{a.to_s.strip}\n\n"
        end
      end

      out
    end
  end
end

Jekyll::Hooks.register :site, :post_write do |site|
  site.posts.docs.each do |post|
    next if post.data['draft'] == true
    rel = post.url.sub(%r{^/}, '').chomp('/')
    next if rel.empty?

    target = File.join(site.dest, "#{rel}.md")
    FileUtils.mkdir_p(File.dirname(target))
    File.write(target, Jekyll::MarkdownAlternates.render_post_markdown(post, site), encoding: 'UTF-8')
  end
end
