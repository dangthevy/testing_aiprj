import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html(html_str):
    """Strip HTML tags and normalize whitespace for plain-text representations."""
    text = html_str
    text = re.sub(r'(?i)<br\s*/?>', '\n', text)
    text = re.sub(r'(?i)</p>', '\n\n', text)
    text = re.sub(r'(?i)</li>', '\n', text)
    text = re.sub(r'<[^>]+>', '', text)
    # Decode basic HTML entities
    text = re.sub(r'&nbsp;', ' ', text)
    text = re.sub(r'&lt;', '<', text)
    text = re.sub(r'&gt;', '>', text)
    text = re.sub(r'&amp;', '&', text)
    text = re.sub(r'&quot;', '"', text)
    text = re.sub(r'&#39;', "'", text)
    # Normalize spacing
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()

def parse_entry_content(content_html):
    """Split the HTML content of a single entry into individual sub-updates by <h3> tags."""
    if not content_html:
        return []
        
    parts = re.split(r'(?i)<h3>', content_html)
    updates = []
    
    # If no <h3> tag is present, treat the whole block as one update
    if len(parts) == 1:
        text_content = clean_html(content_html)
        if text_content.strip():
            updates.append({
                'type': 'Update',
                'html': content_html,
                'text': text_content
            })
        return updates
        
    for part in parts[1:]:
        subparts = part.split('</h3>', 1)
        if len(subparts) == 2:
            update_type = subparts[0].strip()
            update_html = subparts[1].strip()
        else:
            update_type = 'Update'
            update_html = part.strip()
            
        text_content = clean_html(update_html)
        
        updates.append({
            'type': update_type,
            'html': f"<h3>{update_type}</h3>{update_html}",
            'text': text_content
        })
    return updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/release-notes')
def get_release_notes():
    try:
        headers = {'User-Agent': 'Mozilla/5.0'}
        req = urllib.request.Request(FEED_URL, headers=headers)
        with urllib.request.urlopen(req) as response:
            xml_data = response.read()
        
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title = entry.find('atom:title', ns)
            title_text = title.text if title is not None else "Unknown Date"
            
            updated = entry.find('atom:updated', ns)
            updated_text = updated.text if updated is not None else ""
            
            link = entry.find('atom:link', ns)
            link_href = link.attrib.get('href', '') if link is not None else ""
            
            content = entry.find('atom:content', ns)
            content_html = content.text if content is not None else ""
            
            # Split the entry into atomic updates
            sub_updates = parse_entry_content(content_html)
            
            entries.append({
                'title': title_text,
                'updated': updated_text,
                'link': link_href,
                'updates': sub_updates
            })
            
        return jsonify({
            'success': True,
            'entries': entries
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
