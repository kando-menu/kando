//////////////////////////////////////////////////////////////////////////////////////////
//   _  _ ____ _  _ ___  ____                                                           //
//   |_/  |__| |\ | |  \ |  |    This file belongs to Kando, the cross-platform         //
//   | \_ |  | | \| |__/ |__|    pie menu. Read more on github.com/kando-menu/kando     //
//                                                                                      //
//////////////////////////////////////////////////////////////////////////////////////////

// SPDX-FileCopyrightText: RubberDuck-OpenSourceTeam <https://github.com/RubberDuck-OpenSourceTeam>
// SPDX-License-Identifier: MIT

import { expect } from 'chai';

import { testStringCondition } from '../../src/main/utils/string-condition';

describe('testStringCondition', () => {
  it('matches everything if the condition is empty', () => {
    expect(testStringCondition('', 'anything')).to.be.true;
    expect(testStringCondition('', '')).to.be.true;
  });

  it('matches plain text conditions ignoring case', () => {
    expect(testStringCondition('fire', 'Mozilla Firefox')).to.be.true;
    expect(testStringCondition('FIREFOX', 'firefox')).to.be.true;
    expect(testStringCondition('chrome', 'Mozilla Firefox')).to.be.false;
  });

  it('treats /pattern/flags as a regular expression', () => {
    expect(testStringCondition('/firefox|chrome/i', 'Mozilla Firefox')).to.be.true;
    expect(testStringCondition('/firefox|chrome/i', 'Google Chrome')).to.be.true;
    expect(testStringCondition('/firefox|chrome/i', 'konsole')).to.be.false;
    expect(testStringCondition('/^fire/', 'firefox')).to.be.true;
    expect(testStringCondition('/^fire/', 'Firefox')).to.be.false;
  });

  it('supports regex flags beyond g, i, m and y', () => {
    expect(testStringCondition('/term/s', 'xterm')).to.be.true;
    expect(testStringCondition('/term/s', 'konsole')).to.be.false;
    // Without the i flag the regex is case-sensitive, unlike the plain text match.
    expect(testStringCondition('/term/s', 'XTERM')).to.be.false;
  });

  it('falls back to the text match if there is no closing slash', () => {
    expect(() => testStringCondition('/home', 'konsole')).to.not.throw();
    expect(testStringCondition('/home', '/home/zel')).to.be.true;
    expect(testStringCondition('/HOME', '/home/zel')).to.be.true;
    expect(testStringCondition('/home', 'konsole')).to.be.false;
  });

  it('falls back to the text match for paths which are not regexes', () => {
    // The last segment starts with an upper case letter, so this is not /pattern/flags.
    expect(testStringCondition('/home/zel/Downloads', 'vim /home/zel/Downloads')).to.be
      .true;
    expect(testStringCondition('/home/zel/Downloads', 'konsole')).to.be.false;

    // This looks like /pattern/flags, but 'downloads' is not a valid flag string.
    expect(() => testStringCondition('/home/zel/downloads', 'konsole')).to.not.throw();
    expect(testStringCondition('/home/zel/downloads', '/HOME/ZEL/DOWNLOADS')).to.be.true;
    expect(testStringCondition('/home/zel/downloads', 'konsole')).to.be.false;
  });

  it('falls back to the text match for malformed regexes and flags', () => {
    expect(() => testStringCondition('/(unclosed/i', 'konsole')).to.not.throw();
    expect(testStringCondition('/(unclosed/i', 'konsole')).to.be.false;
    expect(testStringCondition('/(unclosed/i', 'see /(unclosed/i here')).to.be.true;

    expect(() => testStringCondition('/x/ii', 'konsole')).to.not.throw();
    expect(testStringCondition('/x/ii', 'konsole')).to.be.false;
    expect(testStringCondition('/x/ii', 'a /X/II b')).to.be.true;
  });
});
