import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'util';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

if (typeof Blob === 'undefined') {
  global.Blob = class Blob {
    constructor(parts, options) {
      this.parts = parts;
      this.options = options;
    }
  };
}

// Views load on demand: the first one of a file may take more than the default second on a busy machine.
require('@testing-library/react').configure({ asyncUtilTimeout: 4000 });
