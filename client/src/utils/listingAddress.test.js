import assert from 'node:assert/strict'
import test from 'node:test'
import { countryOptions, DEFAULT_COUNTRY, formatListingAddress } from './listingAddress.js'

test('U.S. listing addresses use the existing verification format and preserve ZIP+4 and units', () => {
  assert.deepEqual(countryOptions.find(({ code }) => code === DEFAULT_COUNTRY), {
    code: 'US',
    name: 'United States',
  })
  assert.equal(formatListingAddress({
    streetAddress: ' 123 Example St, Apt 2 ',
    city: ' Example City ',
    state: ' MA ',
    postalCode: ' 01234-5678 ',
    countryCode: DEFAULT_COUNTRY,
  }), '123 Example St Apt 2, Example City, MA 01234-5678')
})

test('a non-U.S. listing address includes the selected country and allows empty region fields', () => {
  assert.equal(formatListingAddress({
    streetAddress: '123 Example Street',
    city: 'Example City',
    state: '',
    postalCode: '',
    countryCode: 'CA',
  }), '123 Example Street, Example City, Canada')
})
