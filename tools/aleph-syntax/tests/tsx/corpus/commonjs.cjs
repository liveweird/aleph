#!/usr/bin/env node
"use strict";
const { join } = require("node:path");
const helper = require("./helper.js");

function Old(name) {
  this.name = name;
}
Old.prototype.greet = function () {
  return "hi " + this.name;
};
module.exports = { Old, join, run: () => helper(new Old("a")) };
exports.extra = 1;
