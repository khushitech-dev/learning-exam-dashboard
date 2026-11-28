'use strict';
/** Netlify Function: /api/search.php -> Express endpoint "search". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('search');
