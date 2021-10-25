<h1 align="center" style="margin-top: 1em; margin-bottom: 3em;">
  <p>Sense Portal</p>
</h1>

An fully-featured interface for exploring rates in DeFi and interacting with the Sense Protocol.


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

### Testing with a local testchain

To start a local testchain, run the testchain script: 

```bash
yarn testchain
```

The script will ask you to chose a `tag` from the [Sense v1](https://github.com/sense-finance/sense-v1) contracts repo. It often makes sense to use to the latest one, but there times where it's useful to use a previous stable version. Note that the `tag` has potential implications for the contracts *and* the deploy scripts, so there  