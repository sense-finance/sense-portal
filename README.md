<h1 align="center" style="margin-top: 1em; margin-bottom: 3em;">
  <p>Sense Portal</p>
</h1>

An fully-featured interface for analyzing rates DeFi interacting with Sense Finance.


## Development

Install it and run:

```bash
npm install
npm run dev
# or
yarn
yarn dev
```

_Requires node version >= v11.15.0_


### Environment

1. Create a local `.env` file
2. Set `INFURA_KEY` to a valid Infura API key
3. Set `ALCHEMY_KEY` to a valid Alchemy API key
4. Set `DATABASE_URL` to the rates db postgres url (ex: `postgresql://...`)
5. Set `NEXT_PUBLIC_FATHOM_SITE_ID` to a valid Fathom Site ID, or leave empty

