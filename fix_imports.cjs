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
  
  // Remove the old bad import
  content = content.replace(/import \{ Tooltip \} from '[^']+';\n/, '');
  
  // Compute correct import
  let importPath = '';
  if (f.startsWith('src/pages/')) importPath = '../components/common/Tooltip';
  else if (f.startsWith('src/components/common/')) importPath = './Tooltip';
  else if (f.startsWith('src/components/reader/')) importPath = '../common/Tooltip';
  else if (f.startsWith('src/components/library/')) importPath = '../common/Tooltip';
  else if (f.startsWith('src/components/')) importPath = './common/Tooltip';

  // Make sure to add it at the top
  if (!content.includes('import { Tooltip }')) {
    content = `import { Tooltip } from '${importPath}';\n` + content;
  }
  
  fs.writeFileSync(f, content, 'utf8');
});
console.log('done fixing imports');
