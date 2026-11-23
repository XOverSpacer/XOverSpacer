# Our approach to testing

Our project contains a significant number of unit, integration and end-to-end tests that cover different layers of our application. Our unit and integration tests use the Vitest framework, while our end-to-end tests use Playwright directly.

Instructions for running the tests and generating a coverage report can be found at [SETUP.md](./SETUP.md).

Our unit and integration tests have the same base filename as the files they test, but include `.browser.test.tsx` or `.test.ts` at the end instead so that Vitest recognises them as test files. Common code used for testing can be found in `src/test-utils`. Our end-to-end tests can be found in `/e2e/`.

Please see [TEST-ARTEFACTS.md](./TEST-ARTEFACTS.md) for our current test counts and coverage statistics.

We have a layered approach to testing, with faster Node tests and slower browser tests. Our browser tests use a Chromium browser so that we can test how our application integrates with browser APIs, such as persistence, rendering components, and handling user input. In general, our Node tests tend to act more like unit tests testing a single component, whereas our browser tests typically see how the backend and frontend work together and combine different parts of the codebase. However, there are exceptions such as our CSV export test in [/src/backend/export/index.test.ts](/src/backend/export/index.test.ts) which handles the whole flow of importing files, modifying them and exporting them like a user would, and browser tests like the ErrorModal ones that only render the component but mock their dependencies.

Our automated testing suite was augmented by human testing, especially with using the 3D view and finding strange edge cases. Our quality assurance revealed major flaws within dependencies that we've fixed, for example by vendoring components like selection and scrolling in 3.js and making adjustments where required.
