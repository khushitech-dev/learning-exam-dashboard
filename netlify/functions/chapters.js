'use strict';
/** Netlify Function: /api/chapters.php -> Express endpoint "chapters". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('chapters');
