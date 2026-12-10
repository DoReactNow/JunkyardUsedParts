#!/bin/sh
# Encrypts data/catalog/*.gz into data/catalog.tar.gz.enc (committed; the plain files never are).
# The passphrase is in .catalog-key (git-ignored) and in the GitHub secret CATALOG_KEY, which deploys use to decrypt.
set -e
cd "$(dirname "$0")/.."
tar -czf - -C data/catalog parts.jsonl.gz collections.json.gz | openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt -pass file:.catalog-key -out data/catalog.tar.gz.enc
ls -l data/catalog.tar.gz.enc
