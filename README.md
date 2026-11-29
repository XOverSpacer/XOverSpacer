<p align="center">
  <img src="docs/logo.png" alt="X-OverSpacer" width="420"><br>
  <strong>A DNA origami crossover spacer editor</strong>
</p>

## Overview

An application to easily insert spacers into crossovers in DNA origami. Can import designs from caDNAno and export to oxView and to a spreadsheet for synthesis.

## Quick Start

You can open the application by visiting https://xoverspacer.github.io.

After opening the application, you'll want to visualise DNA origami in it. You can start by importing some of the example JSON files in [/examples](/examples), such as the [simple square](/examples/Square-4helix-Simple.json) or the [simple honeycomb](/examples/Honeycomb-6helix-Simple.json).

The [`Help`](https://xoverspacer.github.io/help) tab contains more information on how to use the application, including video walkthroughs.

Note that this is a client-side browser application. Data is not saved to a server. As such, we strongly recommend making frequent manual backups of any important work.

## Advanced Usage

If you would like to run the application locally, we recommend installing Docker and running the following command:

`docker compose up --build`

Afterwards, you can visit the website at http://localhost:8080.

Further instructions, such as how to build the application from source, can be found at [SETUP.md](/docs/SETUP.md).

## Testing

The application uses Vitest for automated unit and browser-based testing and Playwright for end-to-end tests.

For instructions on running tests locally, including browser setup, see the Testing section in [SETUP.md](docs/SETUP.md).
To learn more about about testing practices, read the information at [TESTING.md](docs/TESTING.md).

## Deployment

If you want to deploy the application yourself, for example to tweak the URL, to use after making adjustments, or because our deployment no longer works, follow these steps to deploy yourself.

We recommend deploying to Cloudflare Workers since it's free and easy to use.

1. Create a Cloudflare account.
2. Run `npm ci` and `npm run build`.
3. Run `npx wrangler deploy` and sign in when prompted.

After deployment, open the URL reported by Wrangler, such as `https://xoverspacer.<your-subdomain>.workers.dev`.

If you want to deploy with another provider, run `npm run build` and upload the static dist folder.

## Further Reading

The rest of our documentation lives in our [docs](docs/) folder.
To learn more about how the web application is structured, read the internal documentation at [ARCHITECTURE.md](docs/ARCHITECTURE.md).
To learn how to run it and set up the developer environment, follow the instructions at [SETUP.md](docs/SETUP.md).
To learn about our testing practices, read the information at [TESTING.md](docs/TESTING.md).

## Notes

This project was originally developed for the UNSW COMP3900 project titled
_The World's Smallest Violin: Molecular Programming for Shape-Controlled DNA Origami_.

## License

This project is currently **not open-source**. All rights are reserved. See [LICENSE](LICENSE).

This may be subject to change in the future.
