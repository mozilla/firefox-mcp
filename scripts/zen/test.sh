#!/bin/sh
set -eu
here=$(cd "$(dirname "$0")" && pwd)
exec swift "$here/watch.swift" node "$here/test.mjs"
