'use strict';
/** Netlify Function: /api/settings.php -> Express endpoint "settings". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('settings');
