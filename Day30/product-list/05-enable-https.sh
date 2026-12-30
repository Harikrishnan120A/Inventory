#!/bin/sh
set -eu

if [ -s /etc/nginx/certs/fullchain.pem ] && [ -s /etc/nginx/certs/privkey.pem ]; then
    cp /etc/nginx/https.conf /etc/nginx/conf.d/default.conf
    echo "TLS certificate and key found; enabling HTTPS."
else
    echo "TLS certificate or key missing; keeping HTTP mode."
fi
