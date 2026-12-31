// The name of the software itself, as opposed to the name of the library running it.
// This is the only place the pages read it from. See "Changing the name" in CONTRIBUTING.md.
(function (root) {
  'use strict';
  const App = (root.App = root.App || {});
  App.product = Object.freeze({
    name: 'Library Help Directory',
    // Shown beside the name, which on its own could sound like help with using the library.
    what: 'A directory of local community services',
    version: '1.0.0',
    source: 'https://github.com/cwrigh13/library-help-directory',
    author: 'Court Laszlo Wright',
    authorLink: 'https://www.cwrigh13.com/',
  });
})(globalThis);
