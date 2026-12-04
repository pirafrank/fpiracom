module Jekyll

  # Exposes a single list of feed entries, merging posts with the news
  # collection so feed.xml can publish both, most recent first.
  class FeedEntries < Generator
    safe true
    # run after PostMetadata, which sets most_recent_edit on posts.
    priority :low

    def generate(site)
      news = site.collections['news']
      entries = site.posts.docs + (news ? news.docs : [])

      # Latest first; relative_path keeps entries sharing a date deterministic.
      entries.sort! do |a, b|
        by_date = effective_date(b) <=> effective_date(a)
        by_date.zero? ? a.relative_path <=> b.relative_path : by_date
      end
      site.data['feed_entries'] = entries
    end

    private

    # Posts are ordered by their latest edit, news items by their date.
    def effective_date(entry)
      entry.data['most_recent_edit'] || entry.date || Time.at(0)
    end

  end
end
