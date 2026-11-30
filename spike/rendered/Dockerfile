# Variant B: the service in Playwright's own image, which carries a Chromium
# matching the pinned Playwright version. The site's renderer is copied in so
# the checks are the same code the command line tool runs. Build from the
# repository root:
#   docker build -f spike/rendered/Dockerfile -t geo-rendered .
#   docker run --rm -p 8787:8787 -m 2g --cpus 1 -e RENDER_TOKEN=local geo-rendered
FROM mcr.microsoft.com/playwright:v1.65.1-noble

WORKDIR /app
COPY spike/rendered/package.json spike/rendered/
COPY site/scripts/lib/render.mjs site/scripts/lib/render.mjs
WORKDIR /app/spike/rendered
# playwright-core and the slim Chromium are not needed in the container; axe-core and playwright are.
RUN npm install --omit=dev --no-package-lock playwright@1.65.1 axe-core@4.14.1
COPY spike/rendered/*.mjs spike/rendered/urls.txt ./

ENV PORT=8787
ENV NODE_ENV=production
USER pwuser
EXPOSE 8787
CMD ["node", "service.mjs"]
