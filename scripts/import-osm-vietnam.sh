#!/usr/bin/env bash
set -euo pipefail
cd "$1"
osmium tags-filter "$2" nwr/sport -o .local/venue-import/sports.osm.pbf --overwrite
osmium export .local/venue-import/sports.osm.pbf --add-unique-id=type_id -a version,timestamp -f geojsonseq -o .local/venue-import/sports.geojsonseq --overwrite
osmium fileinfo "$2" -g header.option.osmosis_replication_timestamp
