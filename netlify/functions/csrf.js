'use strict';
/** Netlify Function: /api/csrf.php -> Express endpoint "csrf". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('csrf');
