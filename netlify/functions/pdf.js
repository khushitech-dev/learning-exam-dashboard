'use strict';
/** Netlify Function: /api/pdf.php -> Express endpoint "pdf". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('pdf');
