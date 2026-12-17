// January–December. Profiles with station IDs use INMET 1991–2020 normals (docs/simulation-climate-sources.json).
export const CLIMATE_PROFILES={
 // Illustrative seasonal curves for gameplay, separate from the station series below.
 amazonia:{name:'Amazon lowlands',rainMm:[260,270,310,290,250,120,85,55,80,125,165,225],rainDays:[20,19,22,21,19,12,9,7,8,11,13,18],temperatureC:[26,26,26,26,27,27,27,28,29,29,28,27]},
 pantanal:{name:'Pantanal floodplain',rainMm:[210,170,145,85,55,28,18,24,58,105,145,185],rainDays:[15,13,11,7,5,3,2,2,5,8,11,14],temperatureC:[28,28,27,26,23,21,21,23,26,28,28,28]},
 pampa:{name:'Southern grasslands',rainMm:[125,120,112,125,110,125,132,108,136,145,105,115],rainDays:[9,9,8,8,8,9,9,8,9,10,8,9],temperatureC:[24,24,22,18,15,12,12,14,15,18,21,23]},
  "mata-atlantica": {
    "station": "83781",
    "period": "1991–2020",
    "name": "SAO PAULO(MIR.de SANTANA)",
    "rainMm": [
      292.1,
      257.7,
      229.1,
      87.0,
      66.3,
      59.7,
      48.4,
      32.3,
      83.3,
      127.2,
      143.9,
      231.3
    ],
    "rainDays": [
      17.0,
      14.0,
      13.0,
      6.0,
      6.0,
      5.0,
      4.0,
      4.0,
      7.0,
      10.0,
      11.0,
      13.0
    ],
    "temperatureC": [
      23.1,
      23.5,
      22.5,
      21.2,
      18.4,
      17.5,
      17.2,
      18.1,
      19.1,
      20.5,
      21.2,
      22.6
    ]
  },
  "cerrado": {
    "station": "83377",
    "period": "1991–2020",
    "name": "BRASILIA",
    "rainMm": [
      206.0,
      179.5,
      226.0,
      145.2,
      26.9,
      3.3,
      1.5,
      16.3,
      38.1,
      141.8,
      253.1,
      241.1
    ],
    "rainDays": [
      16.0,
      14.0,
      15.0,
      9.0,
      3.0,
      1.0,
      0.0,
      2.0,
      4.0,
      10.0,
      17.0,
      18.0
    ],
    "temperatureC": [
      21.9,
      21.9,
      21.8,
      21.6,
      20.3,
      19.3,
      19.3,
      21.0,
      22.8,
      23.1,
      21.7,
      21.7
    ]
  },
  "caatinga": {
    "station": "82983",
    "period": "1991–2020",
    "name": "PETROLINA",
    "rainMm": [
      83.5,
      78.1,
      83.6,
      45.8,
      11.0,
      5.7,
      4.5,
      1.7,
      2.3,
      9.2,
      46.5,
      47.1
    ],
    "rainDays": [
      6.0,
      6.0,
      6.0,
      4.0,
      2.0,
      2.0,
      1.0,
      1.0,
      0.0,
      1.0,
      3.0,
      4.0
    ],
    "temperatureC": [
      28.2,
      28.1,
      28.0,
      27.6,
      26.6,
      25.2,
      24.6,
      25.2,
      26.9,
      28.5,
      28.8,
      28.6
    ]
  }
};
