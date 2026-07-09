const fs = require('fs');

const files = [
  'src/pages/Library.tsx',
  'src/components/EpubReader.tsx',
  'src/components/PdfReader.tsx',
  'src/components/reader/ReaderToolbar.tsx',
  'src/components/reader/HighlightMenu.tsx',
  'src/components/reader/ThemeDropdown.tsx',
  'src/components/common/Header.tsx',
  'src/components/library/BookCard.tsx',
  'src/components/library/TrackingOverview.tsx',
  'src/components/library/ReadingLists.tsx'
];

files.forEach(f => {
  let content = fs.readFileSync(f, 'utf8');
  let originalContent = content;

  // The regex finds elements with data-tooltip="...". 
  // It handles opening tag attributes before and after data-tooltip,
  // the inner content, and the closing tag.
  // Group 1: tag name (button, a, div, label, input)
  // Group 2: attributes before data-tooltip
  // Group 3: tooltip text
  // Group 4: attributes after data-tooltip
  // Group 5: inner content (non-greedy)
  const regex = /<(button|a|div|label|input)([^>]*?)\s+data-tooltip="([^"]*)"([^>]*?)>(.*?)<\/\1>/gs;
  
  // Replace standard tags that have children
  content = content.replace(regex, (match, tag, before, text, after, inner) => {
    return `<Tooltip text="${text}">\n<${tag}${before}${after}>${inner}</${tag}>\n</Tooltip>`;
  });
  
  // Handle self-closing tags like input
  const selfClosingRegex = /<(input)([^>]*?)\s+data-tooltip="([^"]*)"([^>]*?)\/>/gs;
  content = content.replace(selfClosingRegex, (match, tag, before, text, after) => {
    return `<Tooltip text="${text}">\n<${tag}${before}${after}/>\n</Tooltip>`;
  });
  
  // If the file changed, we need to add the import statement.
  if (content !== originalContent) {
    // Determine the relative path to Tooltip.tsx based on the current file
    let importPath = '';
    const depth = f.split('/').length - 2; // src/pages/Library.tsx -> 2 - 2 = 0
    if (depth === 0) importPath = './components/common/Tooltip';
    else if (depth === 1) importPath = '../common/Tooltip';
    else if (depth === 2) importPath = '../../common/Tooltip';
    else importPath = '../../../common/Tooltip';
    
    // Add import after the last import statement or at the top
    if (!content.includes('import { Tooltip }')) {
       // Just insert it at the top
       content = `import { Tooltip } from '${importPath}';\n` + content;
    }
  }

  fs.writeFileSync(f, content, 'utf8');
});
console.log('done wrapping');
