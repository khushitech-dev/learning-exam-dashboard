'use strict';
/** Netlify Function: /api/subjects.php -> Express endpoint "subjects". */
const { makeHandler } = require('../../src/lambda');

exports.handler = makeHandler('subjects');
