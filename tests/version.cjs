/* The versioned address of a script in this checkout, such as routes.js?v=... */
const html = require('fs').readFileSync(require('path').join(__dirname, '../index.html'), 'utf8');
module.exports = file => html.match(new RegExp('(?<![a-z0-9-])' + file.replace('.', '[.]') + '[?]v=[^"\' ]+'))[0];
