# Standard installation instructions

You can run the application using docker compose and the command `docker compose up --build`, where it'll be accessible on localhost:8080.

If you would like to choose the port, you can use the Dockerfile directly and use the following commands:

```
docker build -t x-overspacer .
docker run --rm -p 8080:80 x-overspacer
```

# Building from source

We recommend building the application from its source code to improve the development experience.

1. Install [Node 26](https://nodejs.org/en/download).
2. Install packages: `npm ci`
3. Run: `npm run build`
4. Run: `npm run preview`

# Development setup instructions

If you are developing the application, you can use vite's hot reload feature to automatically
refresh the server whenever you update the source code. You can use these steps to do this:

1. Install [Node 26](https://nodejs.org/en/download).
2. Install packages: `npm ci`
3. Run: `npm run dev`

## Testing

We have a few different options to run our tests. You can find out more about our approach at testing in [TESTING.md](./TESTING.md).

To run our browser and e2e tests you'll need to setup up a browser first by running the command: `npx playwright install chromium`.

Here are the different options for our tests:

- Run unit tests: `npm test`
- Run browser tests: `npm run test:browser`
- Run e2e tests: `npm run test:e2e`
- Run all tests: `npm run test:all`
- Run unit and integration tests with the browser test UI open: `npm run test:watch`
- Run unit and integration tests and generate a coverage report: `npm run test:coverage`

## Linting/Formatting

Lint: `npm run lint`
Format: `npm run fmt`

## Pre-commit

Lints and formats automatically on commit.

Install: `npx prek install`
Run manually: `npx prek run`
