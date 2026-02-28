
import os

file_path = '/Users/ettore/Desktop/OFFICINA/Progetto/net.html'

with open(file_path, 'r') as f:
    content = f.read()

# The string to search for
search_str = '<div class="ep-post-footer ep-post-actions">'
# The string to append after the search string (the new button)
new_button = '''
            <button type="button" class="ep-action-btn" data-action="save">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
              <span>Da leggere</span>
            </button>'''

# We want to insert it after the div opening, but before the next element.
# The file has:
# <div class="ep-post-footer ep-post-actions">
#   <button ...
#
# So we can just replace the div opening tag with the div opening tag + new button.

replacement = search_str + new_button

new_content = content.replace(search_str, replacement)

with open(file_path, 'w') as f:
    f.write(new_content)

print(f"Updated {file_path}")
