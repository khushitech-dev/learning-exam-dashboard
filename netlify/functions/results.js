'use strict';
/** Netlify Function: /api/results.php -> Express endpoint "results". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('results');
