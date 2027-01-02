var json_universe = {
  "type": "FeatureCollection",
  "name": "observable_universe",
  "crs": {
    "type": "name",
    "properties": {
      "name": "urn:ogc:def:crs:OGC:1.3:CRS84"
    }
  },
  "features": [
    {
      "type": "Feature",
      "properties": {
        "number": 1,
        "name": "Laniakea Supercluster",
        "id": "observable-universe-laniakea-supercluster",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Laniakea_Supercluster",
        "wiki_cs": "https://cs.wikipedia.org/wiki/Laniakea",
        "desc": "Laniakea is the vast home region of our Milky Way and many nearby galaxies. Across about 520 million light-years, galaxies drift toward shared centers of gravity, revealing how matter shapes the largest neighborhoods in space.",
        "img": "laniakea.jpg",
        "size": 520000000,
        "mass": 100000000000000000,
        "galaxies": 100000,
        "distanceBly": 0,
        "redshift": 0,
        "ra_deg": 0,
        "dec_deg": 0,
        "position_accuracy": "origin",
        "angleDeg": 0,
        "elevationDeg": 0,
        "p3": [
          0,
          0,
          0
        ],
        "marker_radius_px": 12,
        "short_label": "Laniakea",
        "label_priority": 200,
        "science": {
          "discovery": "2014 · region defined from galaxy motions in Cosmicflows-2",
          "observed_by": "Cosmicflows-2 galaxy distances and peculiar velocities",
          "aliases": "Laniakea; our home supercluster",
          "members": {
            "value": 100000,
            "label": "galaxies (approx.)"
          },
          "mass_label": "≈1 × 10^17 M☉ (estimated)",
          "fact": "Laniakea is defined by the inward flow of galaxies after cosmic expansion is subtracted. It is a flow basin, not a gravitationally bound object.",
          "timeline_note": "Nearby universe; galaxies across this region are seen at slightly different epochs.",
          "source": [
            {
              "label": "Tully et al. · Nature (2014)",
              "url": "https://doi.org/10.1038/nature13674"
            }
          ],
          "hide_single_redshift": true
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          0,
          25
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 2,
        "name": "Quipu",
        "id": "observable-universe-quipu",
        "type": "superstructure",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Quipu_(cosmic_structure)",
        "desc": "Quipu is a giant chain of galaxy clusters named for the Inca's knotted cords. It stretches about 1.4 billion light-years, making it one of the largest structures found in the nearby universe. Mapping it helps scientists trace how the cosmic web grows.",
        "size": 1396000000,
        "distance_ly": 617000000,
        "distanceBly": 0.617,
        "redshift": 0.043,
        "ra_deg": 70,
        "dec_deg": -10,
        "position_accuracy": "approximate",
        "angleDeg": 70,
        "elevationDeg": -10,
        "p3": [
          0.20782,
          0.570982,
          -0.107141
        ],
        "marker_radius_px": 8,
        "short_label": "Quipu",
        "label_priority": 130,
        "img": "quipu.jpg",
        "science": {
          "discovery": "2025 · reported as a superstructure",
          "observed_by": "CLASSIX X-ray galaxy-cluster survey (ROSAT data)",
          "aliases": "Quipu superstructure",
          "members": {
            "value": 68,
            "label": "galaxy clusters in the map catalogue"
          },
          "mass_label": "≈2 × 10^17 M☉ (estimated)",
          "redshift_note": "Representative value for the structure.",
          "fact": "The authors identified Quipu as the largest of five nearby superstructures in their survey; its galaxy clusters trace a long, rope-like pattern.",
          "source": [
            {
              "label": "Böhringer et al. · A&A (2025)",
              "url": "https://doi.org/10.1051/0004-6361/202453582"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          1.680252,
          27.3450566
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 3,
        "name": "Saraswati Supercluster",
        "id": "observable-universe-saraswati-supercluster",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Saraswati_Supercluster",
        "desc": "Saraswati is a huge gathering of galaxy clusters and smaller groups, all linked across a region of space. Its light began traveling billions of years ago, giving us a glimpse of how giant cosmic structures grew in the young universe.",
        "size": 652000000,
        "distance_ly": 3784000000,
        "distanceBly": 3.784,
        "redshift": 0.28,
        "ra_deg": 355.2,
        "dec_deg": 0.3,
        "position_accuracy": "approximate",
        "angleDeg": 355.2,
        "elevationDeg": 0.3,
        "p3": [
          3.770677,
          -0.316633,
          0.019813
        ],
        "marker_radius_px": 8,
        "short_label": "Saraswati",
        "label_priority": 105,
        "img": "saraswati-supercluster.jpg",
        "science": {
          "discovery": "2017 · reported from SDSS data",
          "observed_by": "Sloan Digital Sky Survey · Stripe 82",
          "aliases": "Saraswati supercluster",
          "members": {
            "value": 43,
            "label": "massive galaxy clusters (at least)"
          },
          "mass_label": "≈2 × 10^16 M☉ (estimated total mass)",
          "redshift_note": "Mean redshift of the main cluster sample.",
          "fact": "Its main body contains at least 43 massive galaxy clusters spread across a region over 200 Mpc wide.",
          "source": [
            {
              "label": "Bagchi et al. · arXiv (2017)",
              "url": "https://arxiv.org/abs/1707.03082"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          7.8394245,
          25.9588666
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 4,
        "name": "BOSS Great Wall",
        "id": "observable-universe-boss-great-wall",
        "type": "galaxy-wall",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/BOSS_Great_Wall",
        "desc": "The BOSS Great Wall is a giant region mapped by tracking the light of distant galaxies. It contains four enormous galaxy-cluster groups, showing how matter can gather into walls and chains across the universe. Its shape reveals part of the cosmic web.",
        "size": 1310000000,
        "distance_ly": 6032000000,
        "distanceBly": 6.032,
        "redshift": 0.47,
        "ra_deg": 162,
        "dec_deg": 52,
        "position_accuracy": "approximate",
        "angleDeg": 162,
        "elevationDeg": 52,
        "p3": [
          -3.53191,
          1.147587,
          4.753281
        ],
        "marker_radius_px": 8,
        "short_label": "BOSS Great Wall",
        "label_priority": 105,
        "img": "boss-great-wall.jpg",
        "science": {
          "discovery": "2016 · mapped in the BOSS galaxy survey",
          "observed_by": "SDSS-III / Baryon Oscillation Spectroscopic Survey (BOSS)",
          "aliases": "BGW; BOSS Great Wall",
          "redshift_note": "Representative redshift of the mapped system.",
          "fact": "The reported complex is made of two large walls and two additional superclusters identified in the same galaxy survey.",
          "source": [
            {
              "label": "Saar et al. · A&A (2016)",
              "url": "https://doi.org/10.1051/0004-6361/201628261"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -8.6109229,
          29.3008925
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 5,
        "name": "Hyperion Proto-supercluster",
        "id": "observable-universe-hyperion-proto-supercluster",
        "type": "proto-supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Hyperion_proto-supercluster",
        "desc": "Hyperion is a web of young galaxy groups seen when the universe was only about 2.3 billion years old. The groups were still coming together, offering a rare look at a giant cluster in the making. Its size hints at the forces shaping the early cosmos.",
        "size": 489000000,
        "distance_ly": 19277000000,
        "distanceBly": 19.277,
        "redshift": 2.45,
        "ra_deg": 150.1,
        "dec_deg": 2.3,
        "position_accuracy": "survey-footprint",
        "angleDeg": 150.1,
        "elevationDeg": 2.3,
        "p3": [
          -16.697706,
          9.601607,
          0.773621
        ],
        "marker_radius_px": 8,
        "short_label": "Hyperion",
        "label_priority": 130,
        "img": "hyperion-proto-supercluster.jpg",
        "science": {
          "discovery": "2018 · large-scale structure reported",
          "observed_by": "VUDS / VIMOS on the VLT, with COSMOS survey data",
          "aliases": "Hyperion; COSMOS proto-supercluster",
          "redshift_note": "Mean redshift of the protostructure.",
          "fact": "Hyperion is a set of several dense nodes and connecting structures, observed while its future cluster components were still assembling.",
          "source": [
            {
              "label": "Cucciati et al. · A&A (2018)",
              "url": "https://doi.org/10.1051/0004-6361/201833655"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -27.5993621,
          40.273975
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 6,
        "name": "Giant Arc",
        "id": "observable-universe-giant-arc",
        "type": "candidate-large-scale-structure",
        "group": "structure",
        "status": "candidate",
        "wiki": "https://en.wikipedia.org/wiki/Giant_Arc",
        "desc": "The Giant Arc is a reported crescent-shaped pattern traced by light from distant quasars. If the pattern is real, it could stretch across a huge part of space, but astronomers are still checking whether it is one connected structure.",
        "size": 3260000000,
        "distance_ly": 9372000000,
        "distanceBly": 9.372,
        "redshift": 0.8,
        "ra_deg": 215,
        "dec_deg": 34,
        "position_accuracy": "approximate",
        "angleDeg": 215,
        "elevationDeg": 34,
        "p3": [
          -6.364599,
          -4.45654,
          5.240756
        ],
        "marker_radius_px": 8,
        "short_label": "Giant Arc",
        "label_priority": 130,
        "img": "giant-arc.jpg",
        "science": {
          "discovery": "2022 · candidate structure reported",
          "observed_by": "SDSS DR16Q quasar spectra; intervening Mg II absorbers",
          "aliases": "GA; Giant Arc on the Sky",
          "redshift_note": "Approximate redshift of the absorber pattern.",
          "status_note": "Candidate large-scale pattern; not confirmed as one bound object.",
          "fact": "The arc was traced indirectly through magnesium absorption in spectra of background quasars, rather than by seeing a continuous wall of galaxies.",
          "source": [
            {
              "label": "Lopez et al. · MNRAS (2022)",
              "url": "https://doi.org/10.1093/mnras/stac2204"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -11.9681601,
          17.8464716
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 7,
        "name": "Big Ring",
        "id": "observable-universe-big-ring",
        "type": "candidate-large-scale-structure",
        "group": "structure",
        "status": "candidate",
        "wiki": "https://en.wikipedia.org/wiki/Big_Ring",
        "desc": "The Big Ring is a reported circle of gas seen in front of distant quasars. Its enormous size caught astronomers by surprise, and they are still testing whether the pattern is one real structure or a chance arrangement in the data.",
        "size": 1304000000,
        "distance_ly": 9372000000,
        "distanceBly": 9.372,
        "redshift": 0.8,
        "ra_deg": 227,
        "dec_deg": 34,
        "position_accuracy": "approximate",
        "angleDeg": 227,
        "elevationDeg": 34,
        "p3": [
          -5.29895,
          -5.682428,
          5.240756
        ],
        "marker_radius_px": 8,
        "short_label": "Big Ring",
        "label_priority": 105,
        "img": "big-ring.jpg",
        "science": {
          "discovery": "2024 · candidate structure reported",
          "observed_by": "SDSS DR16Q quasar spectra; intervening Mg II absorbers",
          "aliases": "BR; Big Ring on the Sky",
          "redshift_note": "Approximate redshift of the absorber pattern.",
          "status_note": "Candidate large-scale pattern; its physical interpretation remains debated.",
          "fact": "The reported ring is close on the sky and at nearly the same redshift as the Giant Arc, but the two patterns are not proven to form one object.",
          "source": [
            {
              "label": "Lopez et al. · arXiv (2024)",
              "url": "https://arxiv.org/abs/2402.07591"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -9.7440903,
          15.3950893
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 8,
        "name": "Huge-LQG",
        "id": "observable-universe-huge-lqg",
        "type": "large-quasar-group",
        "group": "structure",
        "status": "debated",
        "wiki": "https://en.wikipedia.org/wiki/Huge-LQG",
        "desc": "Huge-LQG is a reported group of 73 bright quasars spread across a vast region of space. The pattern is so large that scientists are still debating whether these powerful beacons truly belong to one connected structure. Its shape is still being tested.",
        "size": 4043000000,
        "distance_ly": 13119000000,
        "distanceBly": 13.119,
        "redshift": 1.27,
        "ra_deg": 164.14,
        "dec_deg": 14.12,
        "position_accuracy": "catalog-mean",
        "angleDeg": 164.14,
        "elevationDeg": 14.12,
        "p3": [
          -12.238314,
          3.47694,
          3.200427
        ],
        "marker_radius_px": 8,
        "short_label": "Huge-LQG",
        "label_priority": 105,
        "img": "huge-lqg.jpg",
        "science": {
          "discovery": "2012 · paper submitted; published 2013",
          "observed_by": "Sloan Digital Sky Survey DR7 quasar catalogue",
          "aliases": "U1.27; Huge Large Quasar Group",
          "members": {
            "value": 73,
            "label": "quasars"
          },
          "redshift_note": "Mean redshift of member quasars.",
          "status_note": "Whether the quasars make one physically connected structure is debated.",
          "fact": "The group was assembled from 73 quasars in a redshift catalogue; its apparent connectedness depends on how group boundaries are defined.",
          "source": [
            {
              "label": "Clowes et al. · MNRAS (2013)",
              "url": "https://doi.org/10.1093/mnras/sts497"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -20.519912,
          31.8644734
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 9,
        "name": "Hercules–Corona Borealis Great Wall",
        "id": "observable-universe-hercules-corona-borealis-great-wall",
        "type": "candidate-large-scale-structure",
        "group": "structure",
        "status": "highly-disputed",
        "wiki": "https://en.wikipedia.org/wiki/Hercules%E2%80%93Corona_Borealis_Great_Wall",
        "wiki_cs": "https://cs.wikipedia.org/wiki/Velk%C3%A1_ze%C4%8F_Hercules-Corona_Borealis",
        "desc": "This possible cosmic wall was suggested by the positions of distant gamma-ray bursts, flashes from powerful explosions. It might stretch across billions of light-years, but the pattern is uncertain because it is based on a small number of events.",
        "distance_ly": 16322000000,
        "distanceBly": 16.322,
        "redshift": 1.8,
        "ra_deg": 245,
        "dec_deg": 44,
        "position_accuracy": "approximate",
        "angleDeg": 245,
        "elevationDeg": 44,
        "p3": [
          -4.961988,
          -10.641018,
          11.338214
        ],
        "marker_radius_px": 8,
        "short_label": "Hercules–Corona Borealis",
        "label_priority": 130,
        "img": "hercules-corona-borealis-great-wall.jpg",
        "science": {
          "discovery": "2014 · gamma-ray-burst clustering reported",
          "observed_by": "Gamma-ray-burst positions and redshift catalogues",
          "aliases": "Great GRB Wall; Hercules–Corona Borealis Wall",
          "redshift_note": "Approximate redshift range assigned to the burst concentration.",
          "status_note": "Proposed from a statistical concentration of gamma-ray bursts; existence as one physical wall is unconfirmed.",
          "fact": "Its claimed extent comes from grouping a limited set of distant explosions, so the existence and size remain uncertain.",
          "source": [
            {
              "label": "Horváth et al. · A&A (2014)",
              "url": "https://doi.org/10.1051/0004-6361/201323020"
            },
            {
              "label": "Horváth et al. · MNRAS (2020)",
              "url": "https://doi.org/10.1093/mnras/staa2489"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -10.6200923,
          1.8478324
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 10,
        "name": "Eridanus Supervoid",
        "id": "observable-universe-eridanus-supervoid",
        "type": "cosmic-void",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/CMB_cold_spot",
        "desc": "The Eridanus Supervoid is a vast region with fewer galaxies than the space around it, near a cold patch in the oldest light in the universe. It may help explain that patch, but scientists are still checking whether the two are linked.",
        "distance_ly": 1962000000,
        "distanceBly": 1.962,
        "redshift": 0.14,
        "ra_deg": 48,
        "dec_deg": -20,
        "position_accuracy": "approximate",
        "angleDeg": 48,
        "elevationDeg": -20,
        "p3": [
          1.233661,
          1.370119,
          -0.671044
        ],
        "marker_radius_px": 8,
        "short_label": "Eridanus Void",
        "label_priority": 118,
        "img": "eridanus-supervoid.jpg",
        "science": {
          "discovery": "2007 · underdensity candidate reported",
          "observed_by": "NVSS radio survey; 2MASS and Dark Energy Survey galaxy maps",
          "aliases": "Eridanus Void; Cold Spot supervoid candidate",
          "redshift_note": "Representative redshift; the underdensity spans a range of distances.",
          "fact": "Galaxy surveys confirm an underdense region in the direction of the CMB Cold Spot, but studies find it cannot by itself account for the full temperature anomaly.",
          "source": [
            {
              "label": "Kovács et al. · MNRAS (2022)",
              "url": "https://doi.org/10.1093/mnras/stab3309"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          3.5866541,
          28.6865463
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Spiderweb Protocluster",
        "id": "observable-universe-spiderweb-protocluster",
        "type": "proto-cluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/MRC_1138%E2%88%92262",
        "desc": "The Spiderweb is a young galaxy cluster growing around a powerful radio galaxy. Nearby galaxies are merging into the group, giving us a rare view of how rich clusters form. Its light comes from when the universe was much younger.",
        "distanceBly": 18.046,
        "redshift": 2.156,
        "ra_deg": 175.202,
        "dec_deg": -26.4857,
        "position_accuracy": "observed",
        "marker_radius_px": 8,
        "size": 200000000,
        "distance_ly": 18046000000,
        "p3": [
          -16.095394,
          1.351002,
          -8.048055
        ],
        "angleDeg": 175.202,
        "elevationDeg": -26.4857,
        "number": 11,
        "short_label": "Spiderweb",
        "label_priority": 105,
        "img": "spiderweb-protocluster.jpg",
        "science": {
          "discovery": "2006 · Hubble imaging published",
          "observed_by": "Hubble Space Telescope; VLT spectroscopy",
          "aliases": "MRC 1138−262; Spiderweb Galaxy protocluster",
          "redshift_note": "Redshift of the central radio galaxy and associated members.",
          "fact": "The central radio galaxy is surrounded by smaller galaxies that are merging into the system, giving this protocluster its “spiderweb” nickname.",
          "source": [
            {
              "label": "Miley et al. · ApJ (2006)",
              "url": "https://doi.org/10.1086/508107"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -29.7995369,
          28.7644944
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "SSA22 Protocluster",
        "id": "observable-universe-ssa22-protocluster",
        "type": "proto-supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/SSA22_Protocluster",
        "desc": "SSA22 is a busy region in the early universe, filled with young galaxies and glowing gas. Long strands connect many of its galaxies, tracing a piece of the cosmic web as it was still taking shape billions of years ago. It offers a view of early growth.",
        "distanceBly": 21.501,
        "redshift": 3.09,
        "ra_deg": 334.3917,
        "dec_deg": 0.2833,
        "position_accuracy": "survey-field",
        "marker_radius_px": 8,
        "size": 330000000,
        "distance_ly": 21501000000,
        "p3": [
          19.388718,
          -9.292971,
          0.106312
        ],
        "angleDeg": 334.3917,
        "elevationDeg": 0.2833,
        "number": 12,
        "short_label": "SSA22",
        "label_priority": 118,
        "img": "ssa22-protocluster.jpg",
        "science": {
          "discovery": "1998 · redshift-space overdensity identified",
          "observed_by": "Keck spectroscopy; Subaru, VLT/MUSE and ALMA follow-up",
          "aliases": "SSA22; SSA 22 protocluster",
          "redshift_note": "Mean redshift of the protocluster.",
          "fact": "SSA22 was first recognized as a concentration of young galaxies and later mapped as a much larger structure of galaxies and glowing hydrogen gas.",
          "source": [
            {
              "label": "Steidel et al. · ApJ (1998)",
              "url": "https://doi.org/10.1086/305073"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          34.8628475,
          11.2901727
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "GN20 Protocluster",
        "id": "observable-universe-gn20-protocluster",
        "type": "proto-cluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Starburst_galaxy",
        "wiki_topic": "starburst galaxies",
        "wiki_topic_cs": "galaxie s překotnou tvorbou hvězd",
        "desc": "The GN20 region is a crowded part of the early universe where dusty galaxies are making stars at an incredible rate. Their activity shows how young galaxies could grow quickly into the giant systems we see across space today.",
        "distanceBly": 24.041,
        "redshift": 4.055,
        "ra_deg": 189.2995,
        "dec_deg": 62.37,
        "position_accuracy": "representative-galaxy",
        "marker_radius_px": 8,
        "distance_ly": 24041000000,
        "p3": [
          -11.002721,
          -1.801666,
          21.299385
        ],
        "angleDeg": 189.2995,
        "elevationDeg": 62.37,
        "number": 13,
        "short_label": "GN20",
        "label_priority": 105,
        "img": "gn20-protocluster.jpg",
        "science": {
          "discovery": "2010 · protocluster environment reported",
          "observed_by": "VLA / EVLA, PdBI and ALMA radio observations",
          "aliases": "GN20 overdensity; GOODS-N GN20",
          "redshift_note": "Redshift of the central GN20 galaxy; associated members span a range.",
          "fact": "GN20 is a dust-rich starburst embedded in an early galaxy overdensity, observed when the universe was about 1.5 billion years old.",
          "source": [
            {
              "label": "Carilli et al. · ApJ (2011)",
              "url": "https://arxiv.org/abs/1105.2451"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -39.7350938,
          20.2839608
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "SPT2349–56 Protocluster",
        "id": "observable-universe-spt2349-56-protocluster",
        "type": "proto-cluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/SPT2349-56",
        "desc": "SPT2349-56 is a tightly packed group of gas-rich galaxies making stars at a remarkable pace. Their combined light shows that the seeds of huge galaxy clusters appeared very early, giving a rare view of galaxies building a giant structure together.",
        "distanceBly": 24.58,
        "redshift": 4.303,
        "ra_deg": 357.4278,
        "dec_deg": -56.6387,
        "position_accuracy": "observed",
        "marker_radius_px": 8,
        "distance_ly": 24580000000,
        "p3": [
          13.503334,
          -0.606618,
          -20.529695
        ],
        "angleDeg": 357.4278,
        "elevationDeg": -56.6387,
        "number": 14,
        "short_label": "SPT2349–56",
        "label_priority": 118,
        "img": "spt2349-56-protocluster.jpg",
        "science": {
          "discovery": "2018 · ALMA spectroscopy revealed the compact core",
          "observed_by": "South Pole Telescope; ALMA; Chandra X-ray Observatory",
          "aliases": "SPT2349−56; SPT-S J2349−56",
          "members": {
            "value": 30,
            "label": "spectroscopically confirmed galaxies (initial sample)"
          },
          "redshift_note": "Spectroscopic redshift of the protocluster core.",
          "fact": "More than 30 confirmed galaxies were packed into a core only about half a million light-years across, with an exceptionally high rate of star formation.",
          "source": [
            {
              "label": "Miller et al. · Nature (2018)",
              "url": "https://doi.org/10.1038/s41586-018-0025-2"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          43.8017985,
          24.7290799
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "TN J1338–1942 Protocluster",
        "id": "observable-universe-tn-j1338-1942-protocluster",
        "type": "proto-cluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/List_of_galaxy_groups_and_clusters#:~:text=TN%20J1338",
        "wiki_topic": "cluster list",
        "wiki_topic_cs": "přehled kup",
        "desc": "A distant radio galaxy sits at the heart of TN J1338, surrounded by young galaxies and glowing gas. This busy region shows that rich galaxy neighborhoods were already forming when the universe was much younger than it is today.",
        "distanceBly": 24.164,
        "redshift": 4.11,
        "ra_deg": 204.6,
        "dec_deg": -19.71,
        "position_accuracy": "representative-galaxy",
        "marker_radius_px": 8,
        "distance_ly": 24164000000,
        "p3": [
          -20.683551,
          -9.469669,
          -8.14954
        ],
        "angleDeg": 204.6,
        "elevationDeg": -19.71,
        "number": 15,
        "short_label": "TN J1338–1942",
        "label_priority": 105,
        "img": "tnj1338-1942-protocluster.jpg",
        "science": {
          "discovery": "2004 · protocluster confirmed around the radio galaxy",
          "observed_by": "Hubble Space Telescope and ground-based spectroscopy",
          "aliases": "TN J1338−1942; MRC 1338−1942 field",
          "redshift_note": "Redshift of the central radio galaxy; members cluster around it.",
          "fact": "The original study found an excess of young galaxies around a powerful radio galaxy, identifying a distant progenitor of a rich present-day cluster.",
          "source": [
            {
              "label": "Venemans et al. · Nature (2004)",
              "url": "https://doi.org/10.1038/nature02125"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -36.6998027,
          9.9877432
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 16,
        "name": "Bullet Cluster",
        "id": "observable-universe-bullet-cluster",
        "type": "galaxy-cluster",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Bullet_Cluster",
        "desc": "The Bullet Cluster formed when two galaxy clusters crashed into each other at great speed. Hot gas slowed during the impact, while most of the mass kept moving, giving strong evidence for dark matter that cannot be seen directly.",
        "img": "bullet-cluster.jpg",
        "distance_ly": 3983000000,
        "distanceBly": 3.983,
        "redshift": 0.296,
        "ra_deg": 104.65,
        "dec_deg": -55.95,
        "position_accuracy": "observed",
        "angleDeg": 104.65,
        "elevationDeg": -55.95,
        "p3": [
          -0.564035,
          2.157641,
          -3.300112
        ],
        "marker_radius_px": 6,
        "short_label": "Bullet Cluster",
        "label_priority": 97,
        "science": {
          "discovery": "2006 · gravitational-lensing mass map published",
          "observed_by": "Chandra X-ray Observatory; Hubble and ground-based telescopes",
          "aliases": "1E 0657−56; 1E 0657−558",
          "redshift_note": "Cluster redshift.",
          "fact": "In this collision, the hot X-ray gas slowed while the lensing mass kept moving, separating most ordinary matter from the mapped mass peaks.",
          "source": [
            {
              "label": "NASA Chandra · Bullet Cluster results (2006)",
              "url": "https://chandra.si.edu/press/06_releases/press_082106.html"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -0.4278522,
          32.2578164
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 17,
        "name": "El Gordo",
        "id": "observable-universe-el-gordo",
        "type": "galaxy-cluster",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/El_Gordo_(galaxy_cluster)",
        "desc": "El Gordo is one of the most massive galaxy-cluster collisions ever seen, with two huge groups crashing together. Its light comes from when the universe was young, challenging ideas about how quickly such enormous clusters could grow.",
        "img": "el-gordo.jpg",
        "distance_ly": 9998000000,
        "distanceBly": 9.998,
        "redshift": 0.87,
        "ra_deg": 15.719,
        "dec_deg": -49.255,
        "position_accuracy": "observed",
        "angleDeg": 15.719,
        "elevationDeg": -49.255,
        "p3": [
          6.281585,
          1.767922,
          -7.574704
        ],
        "marker_radius_px": 6,
        "short_label": "El Gordo",
        "label_priority": 97,
        "science": {
          "discovery": "2011 · Sunyaev–Zel’dovich signal found by ACT",
          "observed_by": "Atacama Cosmology Telescope; Chandra; VLT",
          "aliases": "ACT-CL J0102−4915; SPT-CL J0102−4915",
          "mass_label": "≈1.17 × 10^15 M☉ within r500 (published estimate)",
          "redshift_note": "Cluster redshift.",
          "fact": "Its “fat one” nickname refers to the unusually massive, merging galaxy cluster first picked out in microwave data.",
          "source": [
            {
              "label": "Menanteau et al. · ApJ (2012)",
              "url": "https://doi.org/10.1088/0004-637X/748/1/7"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          17.9672052,
          30.5673676
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 18,
        "name": "Phoenix Cluster",
        "id": "observable-universe-phoenix-cluster",
        "type": "galaxy-cluster",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Phoenix_Cluster",
        "desc": "At the heart of the Phoenix Cluster, cooling gas feeds a burst of new stars. A giant black hole heats that same gas and slows the flow, creating a surprising balance between fresh growth and powerful energy. This balance shapes the cluster's future.",
        "img": "phoenix-cluster.jpg",
        "distance_ly": 7388000000,
        "distanceBly": 7.388,
        "redshift": 0.596,
        "ra_deg": 356.2,
        "dec_deg": -42.7,
        "position_accuracy": "approximate",
        "angleDeg": 356.2,
        "elevationDeg": -42.7,
        "p3": [
          5.417612,
          -0.359837,
          -5.010244
        ],
        "marker_radius_px": 6,
        "short_label": "Phoenix Cluster",
        "label_priority": 97,
        "science": {
          "discovery": "2011 · selected in the South Pole Telescope survey",
          "observed_by": "South Pole Telescope; Chandra X-ray Observatory; Hubble",
          "aliases": "SPT-CL J2344−4243; SPT-CLJ2344−4243",
          "redshift_note": "Cluster redshift.",
          "fact": "Its central galaxy combines a powerful cooling flow with one of the most intense known bursts of star formation in a cluster core.",
          "source": [
            {
              "label": "McDonald et al. · Nature (2012)",
              "url": "https://doi.org/10.1038/nature11379"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          14.0701007,
          25.689435
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 19,
        "name": "Pandora Cluster",
        "id": "observable-universe-pandora-cluster",
        "type": "galaxy-cluster",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Abell_2744",
        "desc": "Pandora is a crowded crash site where several galaxy clusters came together over time. Their combined gravity bends light from galaxies far behind them, helping telescopes see some of the earliest and most distant objects in space.",
        "img": "pandora-cluster-abell-2744.jpg",
        "distance_ly": 4131000000,
        "distanceBly": 4.131,
        "redshift": 0.308,
        "ra_deg": 3.588,
        "dec_deg": -30.398,
        "position_accuracy": "observed",
        "angleDeg": 3.588,
        "elevationDeg": -30.398,
        "p3": [
          3.556133,
          0.222985,
          -2.090301
        ],
        "marker_radius_px": 6,
        "short_label": "Pandora Cluster",
        "label_priority": 97,
        "science": {
          "discovery": "2011 · complex merger history reconstructed",
          "observed_by": "Hubble; VLT; Subaru; Chandra X-ray Observatory",
          "aliases": "Abell 2744; A2744; AC 118; RXCJ0014.3−3022",
          "redshift_note": "Cluster redshift.",
          "fact": "The nickname reflects a collision involving at least four smaller cluster components, each leaving different evidence in the galaxies, gas and dark matter.",
          "source": [
            {
              "label": "Owers et al. · MNRAS (2011)",
              "url": "https://arxiv.org/abs/1103.2772"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          8.4487727,
          26.8502054
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 20,
        "name": "TON 618",
        "id": "observable-universe-ton-618",
        "type": "quasar",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/TON_618",
        "desc": "TON 618 is a brilliant quasar powered by gas spiraling into a giant black hole. The hot gas shines so fiercely that it can outglow the entire galaxy around it, even though its light has traveled billions of years to reach us.",
        "img": "ton-618.jpg",
        "distance_ly": 18323000000,
        "distanceBly": 18.323,
        "redshift": 2.219,
        "ra_deg": 187.104,
        "dec_deg": 31.477,
        "position_accuracy": "observed",
        "angleDeg": 187.104,
        "elevationDeg": 31.477,
        "p3": [
          -15.506806,
          -1.932574,
          9.567469
        ],
        "marker_radius_px": 6,
        "short_label": "TON 618",
        "label_priority": 97,
        "science": {
          "discovery": "1957 · catalogued as a blue object; quasar nature recognized later",
          "observed_by": "Tonantzintla Schmidt telescope; later optical spectroscopy",
          "aliases": "Tonantzintla 618; TON 618",
          "mass_label": "≈4.1 × 10^10 M☉ black hole (model-dependent estimate)",
          "redshift_note": "Quasar redshift.",
          "fact": "Its catalogue entry predates the recognition of quasars; the 1957 survey listed it among faint blue objects photographed at Tonantzintla.",
          "source": [
            {
              "label": "Iriarte & Chavira · UNAM (1957)",
              "url": "https://www.astroscu.unam.mx/bott/BOTT..2-16/PDF/BOTT..2-16_biriarte.pdf"
            },
            {
              "label": "Ge et al. · AJ (2019)",
              "url": "https://doi.org/10.3847/1538-3881/ab0956"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -30.1448551,
          22.888299
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 21,
        "name": "Earendel",
        "id": "observable-universe-earendel",
        "type": "lensed-source",
        "group": "object",
        "status": "nature-debated",
        "wiki": "https://en.wikipedia.org/wiki/Earendel_(astronomical_object)",
        "desc": "Earendel is a distant point of light magnified by a galaxy cluster between it and Earth. It may be one star or a tight group, seen from when the universe was very young. Webb can reveal what kind of object sent this ancient light.",
        "img": "earendel_1.jpg",
        "distance_ly": 27372000000,
        "distanceBly": 27.372,
        "redshift": 5.926,
        "ra_deg": 24.35,
        "dec_deg": -8.45,
        "position_accuracy": "approximate",
        "angleDeg": 24.35,
        "elevationDeg": -8.45,
        "p3": [
          24.666386,
          11.163224,
          -4.022213
        ],
        "marker_radius_px": 6,
        "short_label": "Earendel",
        "label_priority": 118,
        "science": {
          "discovery": "2022 · Hubble detection published",
          "observed_by": "Hubble Space Telescope; JWST/NIRCam and NIRSpec follow-up",
          "aliases": "WHL0137-LS; Sunrise Arc source",
          "redshift_note": "Photometric redshift of the lensed source.",
          "fact": "Webb follow-up has raised the possibility that Earendel is a compact star cluster or unresolved stellar system rather than one isolated star.",
          "source": [
            {
              "label": "Welch et al. · Nature (2022)",
              "url": "https://doi.org/10.1038/s41586-022-04449-y"
            },
            {
              "label": "Pascale et al. · arXiv (2025)",
              "url": "https://arxiv.org/abs/2507.05483"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          44.4625056,
          42.4506523
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 22,
        "name": "JADES-GS-z14-0",
        "id": "observable-universe-jades-gs-z14-0",
        "type": "galaxy",
        "group": "object",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/JADES-GS-z14-0",
        "desc": "JADES-GS-z14-0 is one of the earliest known galaxies, seen less than 300 million years after the Big Bang. Webb found oxygen in its gas, showing that earlier stars had already lived and died there surprisingly quickly. It is a window on cosmic dawn.",
        "img": "jades-gs-z14-0.jpg",
        "distance_ly": 33738000000,
        "distanceBly": 33.738,
        "redshift": 14.18,
        "ra_deg": 53.154,
        "dec_deg": -27.78,
        "position_accuracy": "observed",
        "angleDeg": 53.154,
        "elevationDeg": -27.78,
        "p3": [
          17.899729,
          23.887055,
          -15.724534
        ],
        "marker_radius_px": 6,
        "short_label": "JADES-GS-z14-0",
        "label_priority": 155,
        "science": {
          "discovery": "2024 · JWST spectroscopic confirmation",
          "observed_by": "JWST/NIRSpec and NIRCam; ALMA [O III] follow-up",
          "aliases": "GS-z14-0; JADES-GS-53.08294−27.85563",
          "redshift_note": "Spectroscopic redshift; ALMA refined the initial JWST value.",
          "fact": "ALMA detected oxygen in this galaxy only about 290 million years after the Big Bang, showing that stars had already enriched its gas with heavy elements.",
          "source": [
            {
              "label": "Carniani et al. · Nature (2024)",
              "url": "https://doi.org/10.1038/s41586-024-07860-9"
            },
            {
              "label": "Schouws et al. · ApJ (2025)",
              "url": "https://doi.org/10.3847/1538-4357/adbf1b"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          36.3207305,
          59.3445545
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 23,
        "name": "J0313–1806",
        "id": "observable-universe-j0313-1806",
        "type": "quasar",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/QSO_J0313%E2%88%921806",
        "desc": "J0313-1806 is a quasar seen less than a billion years after the Big Bang, powered by a black hole that had already grown huge. Its early growth raises a big question: how did black holes become so massive so quickly? Its growth pushes current ideas.",
        "img": "j0313-1806.jpg",
        "distance_ly": 29425000000,
        "distanceBly": 29.425,
        "redshift": 7.642,
        "ra_deg": 48.36,
        "dec_deg": -18.105,
        "position_accuracy": "observed",
        "angleDeg": 48.36,
        "elevationDeg": -18.105,
        "p3": [
          18.58337,
          20.901544,
          -9.144095
        ],
        "marker_radius_px": 6,
        "short_label": "J0313–1806",
        "label_priority": 80,
        "science": {
          "discovery": "2021 · distant quasar announced",
          "observed_by": "Magellan; Gemini; Keck; ALMA",
          "aliases": "J0313−1806; QSO J0313−1806",
          "mass_label": "≈1.6 × 10^9 M☉ black hole (published estimate)",
          "redshift_note": "Spectroscopic quasar redshift.",
          "fact": "Its central black hole was already estimated at about 1.6 billion solar masses when the universe was less than 700 million years old.",
          "source": [
            {
              "label": "Wang et al. · ApJL (2021)",
              "url": "https://doi.org/10.3847/2041-8213/abd8c6"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          35.1438928,
          54.6308017
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 24,
        "name": "S5 0014+81",
        "id": "observable-universe-s5-0014-81",
        "type": "quasar",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/S5_0014%2B81",
        "desc": "S5 0014+81 is an exceptionally bright quasar in the constellation Cepheus. A giant black hole powers its shining center, making the object visible across billions of light-years and offering a striking view of a galaxy in action.",
        "img": "s5-0014-81.jpg",
        "distance_ly": 22311000000,
        "distanceBly": 22.311,
        "redshift": 3.366,
        "ra_deg": 4.2853,
        "dec_deg": 81.5856,
        "position_accuracy": "observed",
        "angleDeg": 4.2853,
        "elevationDeg": 81.5856,
        "p3": [
          3.255678,
          0.243956,
          22.070835
        ],
        "marker_radius_px": 6,
        "short_label": "S5 0014+81",
        "label_priority": 80,
        "science": {
          "discovery": "1983 · reported among the most luminous known quasars",
          "observed_by": "Radio and optical surveys; Swift, NuSTAR and Fermi follow-up",
          "aliases": "S5 0014+81; S5 0014+813; QSO B0014+81",
          "redshift_note": "Quasar redshift.",
          "fact": "Its spectrum and luminosity were studied early because it was an exceptionally bright high-redshift quasar.",
          "source": [
            {
              "label": "Kühr et al. · ApJ (1983)",
              "url": "https://doi.org/10.1086/184166"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          39.8107906,
          29.0034402
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 25,
        "name": "Cosmic Horseshoe",
        "id": "observable-universe-cosmic-horseshoe",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Cosmic_Horseshoe",
        "desc": "A massive foreground galaxy bends the light of this distant, star-forming galaxy into a near-complete ring. This natural magnifying lens makes the faraway galaxy appear brighter and larger, so astronomers can study it in greater detail.",
        "img": "cosmic-horseshoe.jpg",
        "distance_ly": 19002154096,
        "distanceBly": 19.002,
        "redshift": 2.3811,
        "ra_deg": 177.139458333,
        "dec_deg": 19.494469444,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 177.139458333,
        "elevationDeg": 19.494469444,
        "p3": [
          -17.890511002,
          0.893942203,
          6.341320346
        ],
        "marker_radius_px": 6,
        "short_label": "Cosmic Horseshoe",
        "label_priority": 75,
        "designation": "J1148+1930 / LRG 3-757",
        "sources": [
          "https://academic.oup.com/mnras/article/464/4/4823/2417449",
          "https://esahubble.org/images/potw1151a/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2007 · Einstein ring found in SDSS images",
          "observed_by": "Sloan Digital Sky Survey; SAO 6-m telescope; Hubble follow-up",
          "aliases": "SDSS J1148+1930; J1148+1930; CSWA 2",
          "fact": "The foreground galaxy bends a more distant star-forming galaxy into an almost complete ring, making the background source easier to study.",
          "source": [
            {
              "label": "Belokurov et al. · ApJL (2007)",
              "url": "https://doi.org/10.1086/524948"
            },
            {
              "label": "Quider et al. · MNRAS (2017)",
              "url": "https://doi.org/10.1093/mnras/stw2726"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -31.522370038,
          27.909974235
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 26,
        "name": "Molten Ring",
        "id": "observable-universe-molten-ring",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Strong_gravitational_lensing",
        "wiki_cs": "https://cs.wikipedia.org/wiki/Siln%C3%A9_gravita%C4%8Dn%C3%AD_%C4%8Do%C4%8Dkov%C3%A1n%C3%AD",
        "desc": "The Molten Ring is a distant, dusty galaxy stretched into a bright ring by the gravity of a galaxy cluster in front of it. This natural lens magnifies the faint galaxy, making its stars and gas much easier for telescopes to study.",
        "img": "molten-ring.jpg",
        "distance_ly": 14492968782,
        "distanceBly": 14.493,
        "redshift": 1.4796,
        "ra_deg": 35.239958333,
        "dec_deg": -38.551186111,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 35.239958333,
        "elevationDeg": -38.551186111,
        "p3": [
          9.257166716,
          6.539886156,
          -9.032214435
        ],
        "marker_radius_px": 6,
        "short_label": "Molten Ring",
        "label_priority": 75,
        "designation": "GAL-CLUS-022058s",
        "sources": [
          "https://arxiv.org/abs/2106.14281",
          "https://esahubble.org/images/potw2050a/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2020 · Hubble image released; spectroscopic study followed",
          "observed_by": "Hubble/WFC3; VLT/FORS; APEX",
          "aliases": "GAL-CLUS-022058s; GAL-CLUS J022058.15−023154.5",
          "fact": "This is one of the most complete known Einstein rings; its nickname refers to its molten appearance and the Fornax field.",
          "source": [
            {
              "label": "Dye et al. · ApJ (2021)",
              "url": "https://arxiv.org/abs/2106.14281"
            },
            {
              "label": "NASA Hubble · Molten Ring image",
              "url": "https://science.nasa.gov/missions/hubble/hubble-sees-a-molten-ring/"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          21.796128896,
          38.607993752
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 27,
        "name": "Question Mark Galaxy",
        "id": "observable-universe-question-mark-galaxy",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://fr.wikipedia.org/wiki/MACS_J0417.5-1154",
        "wiki_topic": "foreground cluster",
        "wiki_topic_cs": "kupa v popředí",
        "desc": "A galaxy cluster bends the light of two distant galaxies into a shape that looks like a question mark. This unusual image comes from gravity along the line of sight, not the real shape of either galaxy. It shows how mass can reshape light.",
        "img": "question-mark-galaxy.jpg",
        "distance_ly": 10013975124,
        "distanceBly": 10.014,
        "redshift": 0.8718,
        "ra_deg": 64.394166667,
        "dec_deg": -11.908888889,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 64.394166667,
        "elevationDeg": -11.908888889,
        "p3": [
          4.23466772,
          8.836124567,
          -2.066443742
        ],
        "marker_radius_px": 6,
        "short_label": "Question Mark Galaxy",
        "label_priority": 75,
        "designation": "Question Mark Pair behind MACS J0417.5-1154",
        "sources": [
          "https://academic.oup.com/mnras/article/532/1/577/7686125",
          "https://science.nasa.gov/asset/webb/question-mark-galaxy-hubble-and-webb-image/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2024 · Webb image released",
          "observed_by": "JWST/NIRCam and Hubble Space Telescope",
          "aliases": "Question Mark Galaxy; MACS J0417.5−1154 lens field",
          "fact": "The question-mark shape is a gravitationally distorted image pattern in a cluster field, not the actual outline of a single galaxy.",
          "source": [
            {
              "label": "Diego et al. · MNRAS (2024)",
              "url": "https://academic.oup.com/mnras/article/532/1/577/7686125"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          8.803322727,
          39.505502268
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 28,
        "name": "Sunburst Arc",
        "id": "observable-universe-sunburst-arc",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Sunburst_Galaxy",
        "desc": "The Sunburst Arc is a distant galaxy whose light appears in several bright images around a cluster in front of it. These magnified views help astronomers study how powerful light escapes from young galaxies in the early universe.",
        "img": "sunburst-arc.jpg",
        "distance_ly": 18960965238,
        "distanceBly": 18.961,
        "redshift": 2.37094,
        "ra_deg": 237.530472,
        "dec_deg": -78.182525,
        "position_accuracy": "approximate",
        "position_note": "Published observed lensed-image knot 5.1; source distance.",
        "angleDeg": 237.530472,
        "elevationDeg": -78.182525,
        "p3": [
          -2.084647761,
          -3.276085147,
          -18.559087062
        ],
        "marker_radius_px": 6,
        "short_label": "Sunburst Arc",
        "label_priority": 75,
        "designation": "PSZ1-ARC G311.6602-18.4624",
        "sources": [
          "https://doi.org/10.1051/0004-6361/201732173",
          "https://astronavarre.github.io/files/Sharon_2022_ApJ_941_203.pdf"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2016 · strongly lensed source reported",
          "observed_by": "Hubble; VLT/MUSE; Chandra; JWST follow-up",
          "aliases": "PSZ1-ARC G311.6602−18.4624; Sunburst Galaxy",
          "fact": "The cluster creates many separate magnified images of the same galaxy, letting astronomers study how ionizing light escapes it.",
          "source": [
            {
              "label": "Rivera-Thorsen et al. · A&A (2017)",
              "url": "https://doi.org/10.1051/0004-6361/201732173"
            },
            {
              "label": "Sharon et al. · ApJ (2022)",
              "url": "https://arxiv.org/abs/2209.03417"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -16.297451016,
          -0.235371338
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 29,
        "name": "Cosmic Gems Arc",
        "id": "observable-universe-cosmic-gems-arc",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/SPT0615-JD",
        "desc": "Webb reveals tiny groups of stars inside the stretched light of this early galaxy. A galaxy cluster magnifies the view, letting astronomers look closely at a young system and see how small star groups helped it begin to grow.",
        "img": "cosmic-gems-arc.jpg",
        "distance_ly": 31148557336,
        "distanceBly": 31.149,
        "redshift": 9.625,
        "ra_deg": 93.979333333,
        "dec_deg": -57.772225,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 93.979333333,
        "elevationDeg": -57.772225,
        "p3": [
          -1.152754814,
          16.571055648,
          -26.349646964
        ],
        "marker_radius_px": 6,
        "short_label": "Cosmic Gems Arc",
        "label_priority": 75,
        "designation": "SPT0615-JD / Cosmic Gems",
        "sources": [
          "https://arxiv.org/abs/2507.18705",
          "https://esawebb.org/images/weic2418e/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2018 · Hubble/RELICS candidate; z confirmed in 2025",
          "observed_by": "Hubble/RELICS; JWST/NIRCam and NIRSpec",
          "aliases": "SPT0615-JD; SPT0615-JD1; Cosmic Gems Arc",
          "fact": "Webb resolved several compact star-forming knots in the magnified galaxy; the foreground cluster acts as a natural telescope.",
          "source": [
            {
              "label": "Messa et al. · arXiv (2025)",
              "url": "https://arxiv.org/abs/2507.18705"
            },
            {
              "label": "Welch et al. · Nature (2024)",
              "url": "https://doi.org/10.1038/s41586-024-07703-7"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -2.424992276,
          62.75344504
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 30,
        "name": "Firefly Sparkle",
        "id": "observable-universe-firefly-sparkle",
        "type": "gravitationally lensed galaxy",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Galaxy_formation_and_evolution",
        "wiki_topic": "galaxy formation",
        "wiki_topic_cs": "vznik galaxií",
        "desc": "Firefly Sparkle is a small, young galaxy magnified by a cluster in front of it. Webb can pick out ten groups of stars inside, revealing the building blocks of a growing galaxy. Their different ages may reveal its long growth.",
        "img": "firefly-sparkle.jpg",
        "distance_ly": 30053945869,
        "distanceBly": 30.054,
        "redshift": 8.296,
        "ra_deg": 215.949125,
        "dec_deg": 24.084622222,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 215.949125,
        "elevationDeg": 24.084622222,
        "p3": [
          -22.211765015,
          -16.107677826,
          12.264577949
        ],
        "marker_radius_px": 6,
        "short_label": "Firefly Sparkle",
        "label_priority": 75,
        "designation": "Firefly Sparkle behind MACS J1423.8+2404",
        "sources": [
          "https://www.nature.com/articles/s41586-024-08293-0",
          "https://science.nasa.gov/asset/webb/firefly-sparkle-galaxy-and-companions-in-galaxy-cluster-macs-j1423-nircam-image/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "2024 · detailed JWST study published",
          "observed_by": "Hubble/CLASH; Keck/MOSFIRE; JWST/NIRCam and NIRSpec",
          "aliases": "Firefly Sparkle; MACS J1423.8+2404 lensed source",
          "members": {
            "value": 10,
            "label": "resolved star-cluster candidates"
          },
          "fact": "The ten bright knots may resemble the building blocks of a young Milky Way-like galaxy; the source-plane galaxy is only about 0.3 kpc across.",
          "source": [
            {
              "label": "Mowla et al. · Nature (2024)",
              "url": "https://doi.org/10.1038/s41586-024-08293-0"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          -40.78154297,
          -3.083149962
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 31,
        "name": "Einstein Cross",
        "id": "observable-universe-einstein-cross",
        "type": "gravitationally lensed quasar",
        "group": "bonus",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Einstein_Cross",
        "wiki_cs": "https://cs.wikipedia.org/wiki/Einstein%C5%AFv_k%C5%99%C3%AD%C5%BE",
        "desc": "The Einstein Cross is one distant quasar that appears as four bright points around a galaxy in front of it. The foreground galaxy's gravity bends the quasar's light in several directions, creating a striking pattern in the sky.",
        "img": "einstein-cross.jpg",
        "distance_ly": 15754961073,
        "distanceBly": 15.755,
        "redshift": 1.695,
        "ra_deg": 340.12625,
        "dec_deg": 3.358611111,
        "position_accuracy": "approximate",
        "position_note": "Apparent lensed-image direction approximated by the published object/image-field centre; source distance, not foreground lens distance.",
        "angleDeg": 340.12625,
        "elevationDeg": 3.358611111,
        "p3": [
          14.791209221,
          -5.346679679,
          0.923008448
        ],
        "marker_radius_px": 6,
        "short_label": "Einstein Cross",
        "label_priority": 75,
        "designation": "QSO 2237+0305",
        "sources": [
          "https://arxiv.org/abs/0807.4175",
          "https://esahubble.org/images/potw1204a/"
        ],
        "distance_definition": "present-day radial comoving; flat LCDM H0=67.4 km/s/Mpc, Omega_m=0.315, 1 Mpc=3.26156 Mly",
        "image_provenance": "User-supplied image",
        "science": {
          "discovery": "1985 · gravitational lens system reported",
          "observed_by": "Optical spectroscopy and VLA; Hubble and Chandra follow-up",
          "aliases": "QSO 2237+0305; Q2237+0305; Huchra’s Lens",
          "fact": "The four bright points are multiple lensed images of one quasar; the foreground galaxy sits almost directly in front of it.",
          "source": [
            {
              "label": "Huchra et al. · AJ (1985)",
              "url": "https://ntrs.nasa.gov/citations/19850050100"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          26.951634427,
          17.878880587
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "name": "Observable limit (CMB)",
        "id": "observable-universe-cmb",
        "type": "cosmic-microwave-background",
        "group": "boundary",
        "status": "established",
        "img": "space-cmb.jpg",
        "image_provenance": "User-supplied image",
        "wiki": "https://en.wikipedia.org/wiki/Cosmic_microwave_background",
        "wiki_cs": "https://cs.wikipedia.org/wiki/Reliktn%C3%AD_z%C3%A1%C5%99en%C3%AD",
        "desc": "<p>The Cosmic Microwave Background is the oldest light we can observe, released when the universe became transparent about 380,000 years after the Big Bang. It surrounds us in every direction, marking the surface of last scattering.</p>",
        "science": {
          "source": [
            {
              "label": "NASA · Cosmic Microwave Background",
              "url": "https://science.nasa.gov/universe/the-big-bang/"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          1.315123736,
          26.450417445
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 32,
        "name": "Shapley Supercluster",
        "img": "shapley-supercluster.jpg",
        "id": "observable-universe-shapley-supercluster",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Shapley_Supercluster",
        "desc": "The Shapley region is a dense network of galaxy clusters and groups mapped with thousands of measured galaxy velocities. Its apparent depth is shown in redshift space, where local motions can stretch or compress structures.",
        "distance_ly": 690957309,
        "distanceBly": 0.691,
        "redshift": 0.05003,
        "ra_deg": 202.4,
        "dec_deg": -30.98472,
        "position_accuracy": "survey-center",
        "position_note": "Central direction from the published Shapley survey; representative recession velocity 15,000 km/s gives an approximate Hubble-flow depth.",
        "angleDeg": 202.4,
        "elevationDeg": -30.984722222222224,
        "p3": [
          -0.5476649037501489,
          -0.2257311841688341,
          -0.3557113832025951
        ],
        "marker_radius_px": 8,
        "short_label": "Shapley",
        "label_priority": 115,
        "science": {
          "discovery": "2020 · combined redshift and velocity catalogue published",
          "observed_by": "SuperCOSMOS astrometry and radial velocities compiled from the literature and new LCO/CTIO observations",
          "aliases": "Shapley Concentration; Shapley Supercluster",
          "members": {
            "value": 5606,
            "label": "galaxies in the 9,000–18,000 km/s survey window; approximate region, not bound-membership labels"
          },
          "redshift_note": "Catalogue velocities are used as a Hubble-flow proxy for the displayed depth; peculiar velocities and cluster motions distort redshift space.",
          "fact": "The 9,000–18,000 km/s interval includes the Shapley concentration and its immediate surroundings. The survey authors caution that fingers of God and infall distort the inferred 3D shape; membership is not assigned to each galaxy here.",
          "source": [
            {
              "label": "Quintana et al. · A&A 638, A27 (2020)",
              "url": "https://arxiv.org/abs/2002.05977"
            },
            {
              "label": "CDS/VizieR · 10,702 galaxies",
              "url": "https://vizier.cfa.harvard.edu/viz-bin/cat/J/A+A/638/A27"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          202.4,
          -30.984722222222224
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 33,
        "name": "Sloan Great Wall",
        "img": "sloan-great-wall.jpg",
        "id": "observable-universe-sloan-great-wall",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Sloan_Great_Wall",
        "desc": "A striking wall-like concentration of galaxies in the SDSS survey. Explore thousands of measured DR7 galaxy positions across the published Sloan Great Wall field; the sampled field includes surrounding structures, so the plotted galaxies are not individually assigned as bound members.",
        "distance_ly": 1015689652,
        "distanceBly": 1.016,
        "redshift": 0.079275,
        "ra_deg": 186.38763,
        "dec_deg": 2.59166,
        "position_accuracy": "survey-center",
        "position_note": "Representative center computed from the measured SDSS DR7 galaxies in the published Sloan Great Wall angular and redshift field.",
        "angleDeg": 186.3876288518946,
        "elevationDeg": 2.591658452722404,
        "p3": [
          -1.008351779578656,
          0.04592699770253637,
          0.11288431974536263
        ],
        "marker_radius_px": 8,
        "short_label": "Sloan Great Wall",
        "label_priority": 115,
        "science": {
          "discovery": "2003 · identified in the SDSS redshift survey",
          "observed_by": "Sloan Digital Sky Survey Data Release 7 spectroscopy",
          "aliases": "SDSS Great Wall; Sloan Great Wall",
          "members": {
            "value": 26779,
            "label": "SDSS DR7 main galaxies in the published sky/redshift survey window; surrounding structures included, not all confirmed members"
          },
          "redshift_note": "Points use observed spectroscopic redshifts and approximate comoving distances; no CMB-frame correction is applied, and peculiar velocities distort depth.",
          "fact": "The plotted survey window follows the region used in studies of the Sloan Great Wall, but it contains foreground/background structures and filaments as well. A galaxy’s position in this cut is not, by itself, a scientific membership assignment.",
          "source": [
            {
              "label": "Einasto et al. · The Sloan Great Wall (2010)",
              "url": "https://www.aanda.org/articles/aa/pdf/2010/14/aa15165-10.pdf"
            },
            {
              "label": "SDSS DR7 public archive",
              "url": "https://www.sdss2.org/dr7/"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          186.3876288518946,
          2.591658452722404
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 34,
        "name": "Coma Supercluster",
        "img": "coma-supercluster.jpg",
        "id": "observable-universe-coma-supercluster",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Coma_Supercluster",
        "desc": "The Coma Supercluster joins the Coma Cluster and Abell 1367 with groups and filaments in the nearby Great Wall. The explorer plots primary SDSS DR7 galaxy spectra from the published Coma survey window; it does not label every plotted galaxy a confirmed member.",
        "distance_ly": 327738046,
        "distanceBly": 0.328,
        "redshift": 0.02345,
        "ra_deg": 186.66992,
        "dec_deg": 25.80299,
        "position_accuracy": "survey-center",
        "position_note": "Representative center computed from the SDSS DR7 galaxies in the published 11.5–13.5 hour RA, +18° to +32° Dec, 4,000–9,500 km/s survey window.",
        "angleDeg": 186.6699246903204,
        "elevationDeg": 25.802986306044108,
        "p3": [
          -0.2930642327944631,
          0.1426571691164854,
          0.034271188467485426
        ],
        "marker_radius_px": 8,
        "short_label": "Coma",
        "label_priority": 115,
        "science": {
          "observed_by": "Sloan Digital Sky Survey Data Release 7 spectroscopy",
          "aliases": "Coma Supercluster; Coma–A1367 region; Great Wall",
          "members": {
            "value": 3952,
            "label": "primary SDSS DR7 galaxies in the published survey window; original study also added 177 CGCG/NED galaxies"
          },
          "redshift_note": "The plot uses observed spectroscopic redshifts and approximate comoving distance. Peculiar velocities, especially the Coma and A1367 fingers of God, distort the depth.",
          "fact": "The published study describes 4,132 galaxies across this region: 3,955 from SDSS and 177 added from CGCG/NED. This view uses 3,952 unique primary SDSS galaxy spectra available in DR7 and does not infer individual supercluster membership.",
          "source": [
            {
              "label": "Gavazzi et al. · SDSS DR7 Coma survey (2010)",
              "url": "https://arxiv.org/abs/1003.3795"
            },
            {
              "label": "SDSS DR7 archive",
              "url": "https://www.sdss2.org/dr7/"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          186.6699246903204,
          25.802986306044108
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "number": 35,
        "name": "Perseus–Pisces Supercluster",
        "img": "perseus-pisces-supercluster-photo.jpg",
        "id": "observable-universe-perseus-pisces-supercluster",
        "type": "supercluster",
        "group": "structure",
        "status": "established",
        "wiki": "https://en.wikipedia.org/wiki/Perseus%E2%80%93Pisces_Supercluster",
        "desc": "The Perseus–Pisces Supercluster is a long nearby galaxy concentration traced by the 2MASS Redshift Survey and the 2M++ density map. This explorer plots 2MRS galaxies in a 50 h⁻¹ Mpc redshift-space sphere around the published density peak; individual plotted galaxies are not asserted to be confirmed members.",
        "distance_ly": 242287314,
        "distanceBly": 0.242,
        "redshift": 0.017345332950303907,
        "ra_deg": 49.51396,
        "dec_deg": 42.03764,
        "position_accuracy": "catalogue-density-peak",
        "position_note": "Published 2M++ Perseus density peak at Galactic l=150°, b=−13°, distance 52 h⁻¹ Mpc; plotted viewing volume has radius 50 h⁻¹ Mpc.",
        "angleDeg": 49.51396170048389,
        "elevationDeg": 42.03764006708977,
        "p3": [
          -0.2044491175595819,
          0.11803875305860603,
          -0.05450278680271481
        ],
        "marker_radius_px": 8,
        "short_label": "Perseus–Pisces",
        "label_priority": 115,
        "science": {
          "observed_by": "2MASS Redshift Survey (2MRS), Huchra et al. (2012)",
          "aliases": "Perseus–Pisces Supercluster; PP supercluster",
          "members": {
            "value": 5836,
            "label": "2MRS galaxies inside the published 50 h⁻¹ Mpc redshift-space viewing sphere; no individual membership assignment"
          },
          "redshift_note": "Depth is approximated from heliocentric cz/H₀. Peculiar velocities distort redshift-space positions, especially in the nearby volume.",
          "fact": "The 2M++ catalogue identifies the Perseus density peak near Galactic l=150°, b=−13° at 52 h⁻¹ Mpc. This view uses the public 2MRS catalogue within a 50 h⁻¹ Mpc sphere around that peak.",
          "source": [
            {
              "label": "Huchra et al. · 2MRS (2012)",
              "url": "https://doi.org/10.1088/0067-0049/199/2/26"
            },
            {
              "label": "Lavaux & Hudson · 2M++ (2011)",
              "url": "https://arxiv.org/abs/1105.6107"
            },
            {
              "label": "2MRS catalogue · VizieR",
              "url": "https://vizier.cfa.harvard.edu/viz-bin/VizieR-3?-source=J%2FApJS%2F199%2F26%2Ftable3"
            }
          ]
        }
      },
      "geometry": {
        "type": "Point",
        "coordinates": [
          49.51396170048389,
          42.03764006708977
        ]
      }
    }
  ]
};
