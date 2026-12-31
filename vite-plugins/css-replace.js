/**
 * Vite plugin that cleans the CSS output of production builds.
 */

function cssReplace() {
  return {
    name: 'piskel-css-replace',
    enforce: 'post',

    generateBundle(options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (fileName.endsWith('.css') && chunk.type === 'asset' && typeof chunk.source === 'string') {
          chunk.source = chunk.source
            // Placeholder left by Vite at the end of the stylesheet.
            .replace(/\n?\/\*\$vite\$:\d+\*\//g, '');
        }
      }

    },
  };
}

module.exports = cssReplace;
