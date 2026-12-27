// jsdom with the machine in another time zone, chosen by the test file:
//   @jest-environment ./jest.time-zone-environment.cjs
//   @jest-environment-options {"timeZone": "Pacific/Auckland"}
// `process.env` inside a test is a copy, so setting TZ there changes nothing.
const { TestEnvironment } = require('jest-environment-jsdom');

module.exports = class TimeZoneEnvironment extends TestEnvironment {
  constructor(config, context) {
    const previous = process.env.TZ;
    process.env.TZ = config.projectConfig.testEnvironmentOptions.timeZone;
    super(config, context);
    this.previousTimeZone = previous;
  }

  async teardown() {
    await super.teardown();
    if (this.previousTimeZone === undefined) delete process.env.TZ;
    else process.env.TZ = this.previousTimeZone;
  }
};
