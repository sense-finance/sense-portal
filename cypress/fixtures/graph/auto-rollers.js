{
  "data": {
    "pools": [
      {
        "poolId": "0x5ad5f864b346445a16fc95c59174269ed288e6400002000000000000000002fc",
        "address": "0x5ad5f864b346445a16fc95c59174269ed288e640",
        "decimals": 18,
        "underlyingVolume": "1.108905488459240572008323821601304",
        "isAutoRoller": true,
        "cooldown": 10 * 24 * 60 * 60, // 10 days
        "lastSettle": 0, // first roll 
        "series": {
          "id": "0x6fc4843aac4786b4420e954a2271be16f225a482-1680307200",
          "target": "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
          "pt": "0x161406b993c4200f8089918840d9055368e0c675",
          "yt": "0x8ede614632d64e13ff10b5f265d6d3e264f915f6",
          "targetName": "wstETH",
          "underlying": "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
          "underlyingName": "stETH",
          "adapter": "0x6fc4843aac4786b4420e954a2271be16f225a482",
          "maturity": 1680307200,
          "issuance": 0,
          "decimals": 18,
          "mscale": null,
          "issuanceFee": "0",
          "adapterMeta": {
            "deployer": "0x78d5f9b8d9be519d7d9af54448ecb1514fc9146d",
            "number": "8"
          }
        }
      },
      {
        "poolId": "0x9f41a3d1ec37090e52a9102b24bc6921a813925f0002000000000000000002fd",
        "address": "0x9f41a3d1ec37090e52a9102b24bc6921a813925f",
        "decimals": 18,
        "impliedRate": "7.858978999794664",
        "pTBalance": "17.296508479769706693",
        "targetBalance": "19.77183364862998816",
        "initScale": "1.080774405154759513",
        "underlyingVolume": "0.02715507206438556507934469769264963",
        "ts": "0.000000002640612622",
        "cooldown": 10 * 24 * 60 * 60, // 10 days
        "lastSettle": 1660307200, 
        "series": {
          "id": "0x6fc4843aac4786b4420e954a2271be16f225a482-1811808000",
          "target": "0x7f39c581f595b53c5cb19bd0b3f8da6c935e2ca0",
          "pt": "0xb4d279e3529ebbc78d48006eaca4440854997d10",
          "yt": "0xc8cb047ef6c072dd6e384b4d71655ec667667874",
          "targetName": "wstETH",
          "underlying": "0xae7ab96520de3a18e5e111b5eaab095312d7fe84",
          "underlyingName": "stETH",
          "adapter": "0x6fc4843aac4786b4420e954a2271be16f225a482",
          "maturity": 2 ** 32 - 1, // This means that the maturity is unset. `type(uint32).max`
          "issuance": 0,
          "decimals": 18,
          "mscale": null,
          "issuanceFee": "0",
          "adapterMeta": {
            "deployer": "0x78d5f9b8d9be519d7d9af54448ecb1514fc9146d",
            "number": "8"
          }
        }
      }
    ]
  }
}
