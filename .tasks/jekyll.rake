desc "remove _site dir and its contents"
task :clean do
  sh "rm -rf _site"
end

desc "live website server with livereload, drafts, and future posts"
task :serve do
  sh "bundle exec jekyll serve --livereload --future --drafts"
end

# Binds to all interfaces so the site is reachable from outside the process
# namespace (Docker port publishing) and from other hosts on the LAN.
desc "live website server like serve, but bound to 0.0.0.0"
task :'serve-all' do
  sh "bundle exec jekyll serve --livereload --future --drafts --host 0.0.0.0"
end

desc "remove _site dir, then build website"
task :build => :clean do
  args = ARGV
  puts "Args: #{args}"
  if !args.empty? && args[1] == '--all'
    sh "bundle exec jekyll build --future --drafts"
  else
    sh "bundle exec jekyll build"
  end
end

desc "remove _site dir, then build website for production"
task :release => :clean do
  ENV['JEKYLL_ENV'] = 'production'
  sh 'printf "\n *** Building for production (content will be minified!) ***\n\n"'
  sh 'bundle exec jekyll build --trace'
end

desc "Run Algolia reindex"
task :algolia do
  sh 'bundle exec jekyll algolia'
end

desc "Update data about AI-gen related posts"
task :related do
  sh "bundle exec jekyll related"
end

# Generate git data from current repo info.
# Useful in environments where the git repo is not available
# (eg: Vercel with shallow clones or copied source files).
desc "Generate _data/git.json with required git info"
task :git do
  sh "rm -f _data/git.json"
  sh ".github/actions/git-info/git_info.sh > _data/git.json"
end
