# ---------------------------------------------------------------------------
# frontend/Dockerfile
# Packages the static SPA into an nginx:alpine image. No build step needed
# (vanilla JS/CSS/HTML). Copies the app and the reverse-proxy config.
# ---------------------------------------------------------------------------
FROM nginx:alpine

# Reverse-proxy + SPA fallback config.
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Static assets.
COPY index.html /usr/share/nginx/html/index.html
COPY css /usr/share/nginx/html/css
COPY js /usr/share/nginx/html/js
COPY fonts /usr/share/nginx/html/fonts

EXPOSE 80
