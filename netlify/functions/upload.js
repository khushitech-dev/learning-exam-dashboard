'use strict';
/** Netlify Function: /api/upload.php -> Express endpoint "upload". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('upload');
