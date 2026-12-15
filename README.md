# research.narenwebworks.in

Source for my research homepage: <https://research.narenwebworks.in>.

Built with [Astro](https://astro.build) as a static site, hosted on AWS Amplify.

```sh
npm install
npm run dev       # local server
npm run check     # build, then run the tests (content, SEO, CSP, layout, accessibility)
```

`deploy/deploy.sh` runs the checks and uploads `dist/` to Amplify. It needs AWS credentials, so it only works from my machine.

The text and figures are mine. Please ask before reusing them.
