# build stage
FROM node:26-alpine AS build

WORKDIR /app

# install packages first for caching
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# main image
FROM nginx:1.31.6-alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
