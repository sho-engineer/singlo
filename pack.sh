#!/bin/sh
set -eu
npm run build
zip -FS -X -r SINGLO.zip *.jsx *.js *.ts *.css *.html *.json .env.example README.md pack.sh public dist
