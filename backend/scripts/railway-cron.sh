#!/usr/bin/env bash
set -e

# Pastikan eksekusi berjalan di direktori backend
if [ -f "artisan" ]; then
    php artisan schedule:run
elif [ -d "backend" ]; then
    cd backend
    php artisan schedule:run
else
    echo "Error: artisan not found" >&2
    exit 1
fi
