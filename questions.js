// ENERGY CONNEXION — Master Game Data
// 1 Example Question (SOLAR PANEL) + 3 Rounds x 16 Questions (48 Total) + Tiebreaker Bank
// 4 Teams · No Elimination · Split Scoring (100 / 50 / 25 / 10) · Zero Negative Points

window.GAME_CONFIG = {
  defaultEventTitle: "ENERGY CONSERVATION WEEK",
  defaultCompanyName: "OFFICE EDITION · 2026",
  tierPoints: [100, 50, 25, 10],
  defaultTeams: [
    { id: 1, name: "SOLAR SPARKS", color: "#ffb703", key: "1" },
    { id: 2, name: "VOLT VIPERS",  color: "#00e5ff", key: "2" },
    { id: 3, name: "WIND WIZARDS", color: "#10e88a", key: "3" },
    { id: 4, name: "HYDRO HEROES", color: "#ff2e93", key: "4" }
  ],
  rounds: [
    {
      id: 1,
      code: "ROUND 01",
      name: "SPARK LINK",
      subtitle: "Speed Warm-Up · No Elimination",
      tagline: "Connect 2 pictures fast! 1st = +100 · 2nd = +50 · 3rd = +25 · 0 negative!",
      questionCount: 16,
      mode: "open",
      revealStyle: "all",
      timerSeconds: 20,
      pointsWrong: 0,
      accent: "#00e5ff",
      accent2: "#3b82f6",
      rules: [
        "16 questions total — all 4 teams race together on every question (no elimination!).",
        "2 visual clues appear together; 20 seconds on the clock to buzz or submit!",
        "Time & order scoring: >10s = +100 · ≤10s (>5s) = +50 · ≤5s = +25 (split 100 → 50 → 25).",
        "Multiple teams can score on the same question while the timer is still running!",
        "Zero negative points — wrong guesses lock your team out for that question only."
      ]
    },
    {
      id: 2,
      code: "ROUND 02",
      name: "POWER STRETCH",
      subtitle: "Progressive Clue Reveal · High Speed",
      tagline: "3 clues unlock 1 by 1! Crack it early before other teams for +100 pts!",
      questionCount: 16,
      mode: "open",
      revealStyle: "stretch",
      timerSeconds: 30,
      pointsWrong: 0,
      accent: "#ff5c00",
      accent2: "#ff2e93",
      rules: [
        "16 questions total — 3 pictures unlock one at a time over a 30-second clock (no elimination!).",
        "Don't wait for all 3 clues — answer with >10s left for +100, 6–10s for +50, or ≤5s for +25!",
        "Split across fast teams: 1st = up to +100 · 2nd = up to +50 · 3rd = up to +25 · 4th = +10.",
        "Timer keeps running until time passes or all 4 teams finish, then the answer reveals!",
        "Zero negative points — wrong answers just lock your team out for that question."
      ]
    },
    {
      id: 3,
      code: "ROUND 03",
      name: "HIGH VOLTAGE",
      subtitle: "Grand Buzzer Finale · Lateral Wordplay",
      tagline: "14 sharp 2-pic puzzles + 2 epic 3-pic finale twists! 100 → 50 → 25 & ZERO negatives!",
      questionCount: 16,
      mode: "open",
      revealStyle: "all",
      timerSeconds: 25,
      pointsWrong: 0,
      accent: "#ffb703",
      accent2: "#ff2e93",
      rules: [
        "16 finale questions — Q33–Q46 have 2 pictures each; Q47 & Q48 have 3 pictures!",
        "25 seconds per question: >10s = +100 · 6–10s = +50 · ≤5s = +25 (split 100 → 50 → 25).",
        "Teams can keep answering before time expires — no answer spoils early!",
        "Zero negative points — take bold shots without losing any hard-earned score!",
        "No elimination — ties are settled with dedicated Tiebreaker puzzles!"
      ]
    }
  ]
};

// Demo / Practice question shown BEFORE starting Round 1 (0 points)
window.EXAMPLE_QUESTION = {
  id: 0, round: 0, isExample: true,
  answer: "SOLAR PANEL",
  aliases: ["Solar Panels"],
  clues: ["sun", "glass_panel"],
  breakdown: ["SUN (Solar)", "PANEL"],
  hint: "Sits on rooftops and turns daylight straight into electricity.",
  hostLine: "DEMO EXAMPLE — Watch how two pictures combine into one Energy Conservation term!",
  fact: "Rooftop solar panels can slash commercial electricity bills by 40–70% and run cleanly for 25+ years."
};

// Tiebreaker questions (includes the 2 removed Round 2 questions: Cycle to Work & Thermostat)
window.TIEBREAKER_QUESTIONS = [
  {
    id: 101, round: 0, isTiebreaker: true, tbLabel: "TB 1",
    answer: "CYCLE TO WORK",
    aliases: ["Bike to Work", "Cycling to Work", "Bicycle Commute"],
    clues: ["bicycle", "briefcase", "city_skyline"],
    breakdown: ["CYCLE (Bicycle)", "WORK (Briefcase)", "COMMUTE (City)"],
    hint: "Pedal your way to the office instead of burning fuel in traffic!",
    hostLine: "TIEBREAKER #1 — Zero petrol, zero parking drama, fastest team wins!",
    fact: "Cycling to work just twice a week instead of driving saves ~150 litres of fuel and cuts ~350 kg of CO₂ a year."
  },
  {
    id: 102, round: 0, isTiebreaker: true, tbLabel: "TB 2",
    answer: "THERMOSTAT",
    aliases: ["Smart Thermostat"],
    clues: ["thermos_flask", "thermometer", "statue"],
    breakdown: ["THERMOS", "TEMPERATURE", "STAT (Statue)"],
    hint: "The smart dial that automatically regulates your room temperature.",
    hostLine: "TIEBREAKER #2 — Blend a tea flask, temperature, and a Greek museum!",
    fact: "Programmable and smart thermostats automatically trim heating and cooling electricity use by 10–15% effortlessly."
  },
  {
    id: 103, round: 0, isTiebreaker: true, tbLabel: "TB 3",
    answer: "SOLAR BATTERY",
    aliases: ["Solar Storage", "Battery Storage"],
    clues: ["sun", "battery"],
    breakdown: ["SOLAR (Sun)", "BATTERY"],
    hint: "Stores daytime sunshine power so your building can use it at night!",
    hostLine: "SUDDEN DEATH TIEBREAKER #3 — Fastest answer takes the crown!",
    fact: "Pairing rooftop solar panels with battery storage lets buildings run on clean sunshine even after sunset."
  }
];

// 48 Main Show Questions (16 per round)
window.QUESTIONS = [
  // =========================================================================
  // ROUND 1: SPARK LINK (16 Questions · 2 images each · 20s)
  // =========================================================================
  {
    id: 1, round: 1, team: 1,
    answer: "WINDMILL",
    aliases: ["Wind Mill", "Wind Turbine"],
    clues: ["wind", "mill"],
    breakdown: ["WIND", "MILL"],
    hint: "Giant spinning blades powered by moving air.",
    hostLine: "Opening question — easy breeze to get the scoreboard moving!",
    fact: "A single modern utility wind turbine can generate enough clean power for over 1,500 homes every year."
  },
  {
    id: 2, round: 1, team: 2,
    answer: "CARPOOL",
    aliases: ["Car Pool", "Carpooling"],
    clues: ["car", "pool"],
    breakdown: ["CAR", "SWIMMING POOL"],
    hint: "What coworkers should do on the morning commute to save fuel.",
    hostLine: "Please don't drive your car into a pool — just share the ride!",
    fact: "Carpooling with 3 colleagues cuts daily commute fuel consumption and tailpipe emissions by up to 75%."
  },
  {
    id: 3, round: 1, team: 3,
    answer: "EARTH HOUR",
    aliases: ["World Earth Hour"],
    clues: ["earth", "clock_hourglass"],
    breakdown: ["EARTH", "HOUR (Clock)"],
    hint: "A famous global lights-off event held every March for 60 minutes.",
    hostLine: "Sixty minutes in the dark — and the whole planet cheers!",
    fact: "Every March, millions across 190+ countries switch off non-essential lights for 60 minutes to champion energy saving."
  },
  {
    id: 4, round: 1, team: 4,
    answer: "LED BULB",
    aliases: ["LED Light", "LED Lamp"],
    clues: ["led_chip", "bulb"],
    breakdown: ["LED DIODE", "BULB"],
    hint: "The bright, energy-saving upgrade for old yellow filament bulbs.",
    hostLine: "Bright idea alert — who locks in +100 first?!",
    fact: "LED bulbs consume 80–85% less electricity than incandescent bulbs and last up to 25 times longer."
  },
  {
    id: 5, round: 1, team: 1,
    answer: "SWITCH OFF",
    aliases: ["Turn Off", "Power Off"],
    clues: ["wall_switch", "power_off"],
    breakdown: ["WALL SWITCH", "OFF"],
    hint: "The simplest 2-word habit when leaving a meeting room.",
    hostLine: "Your mom's favorite two words every time you leave the room!",
    fact: "Simply switching off lights in empty meeting rooms and cabins trims office lighting bills by 20–30%."
  },
  {
    id: 6, round: 1, team: 2,
    answer: "UNPLUG",
    aliases: ["Unplugging", "Disconnect Plug"],
    clues: ["red_x", "plug"],
    breakdown: ["UN / NO (×)", "PLUG"],
    hint: "Do this to your phone charger once it hits 100%.",
    hostLine: "One little pull saves a whole lot of sneaky power!",
    fact: "Unplugging idle chargers, microwaves, and monitors eliminates silent standby electricity waste."
  },
  {
    id: 7, round: 1, team: 3,
    answer: "GREENHOUSE",
    aliases: ["Green House"],
    clues: ["green_paint", "house"],
    breakdown: ["GREEN", "HOUSE"],
    hint: "Also the name of the gases that trap heat in our atmosphere.",
    hostLine: "Fresh coat of paint — literally!",
    fact: "Trapped greenhouse gases warm the planet; burning fossil fuels for electricity is one of the largest drivers."
  },
  {
    id: 8, round: 1, team: 4,
    answer: "POWER BANK",
    aliases: ["Powerbank", "Energy Bank"],
    clues: ["lightning", "piggy_bank"],
    breakdown: ["POWER", "BANK (Piggy Bank)"],
    hint: "Saves juice for your phone when there's no socket nearby.",
    hostLine: "The only bank that charges interest in milliamp-hours!",
    fact: "Just like a piggy bank saves coins, grid-scale battery banks store surplus solar and wind power for peak hours."
  },
  {
    id: 9, round: 1, team: 1,
    answer: "ELECTRIC CAR",
    aliases: ["Electric Vehicle", "EV"],
    clues: ["lightning", "car"],
    breakdown: ["ELECTRIC", "CAR"],
    hint: "Quiet on the road, zero exhaust pipe, charges like a gadget.",
    hostLine: "No petrol bunk queues — just plug and zoom!",
    fact: "Electric vehicles convert over 77% of grid energy into motion, versus only 12–30% for petrol engines."
  },
  {
    id: 10, round: 1, team: 2,
    answer: "HYDRO POWER",
    aliases: ["Hydropower", "Hydroelectricity", "Hydro Energy"],
    clues: ["dam", "lightning"],
    breakdown: ["HYDRO / WATER DAM", "POWER"],
    hint: "Clean electricity generated by rushing water spinning turbines.",
    hostLine: "Dam good question, right? Let's see who's fastest!",
    fact: "Hydropower is the world's largest source of renewable electricity, supplying steady, clean baseload power."
  },
  {
    id: 11, round: 1, team: 3,
    answer: "NET ZERO",
    aliases: ["Net-Zero"],
    clues: ["fishing_net", "zero_num"],
    breakdown: ["NET", "ZERO (0)"],
    hint: "Every company's favorite big climate target for 2050!",
    hostLine: "Not my bank balance at month-end — it's a climate goal!",
    fact: "Net Zero means balancing every tonne of greenhouse gas emitted with an equal amount removed or avoided."
  },
  {
    id: 12, round: 1, team: 4,
    answer: "PEAK HOURS",
    aliases: ["Peak Hour", "Peak Time"],
    clues: ["mountain_peak", "clock_hourglass"],
    breakdown: ["PEAK (Mountain)", "HOURS (Clock)"],
    hint: "The busiest times of day when electricity demand surges highest.",
    hostLine: "Climb to the top and check your watch!",
    fact: "Shifting heavy loads outside peak evening hours reduces grid strain and avoids dirtier backup power plants."
  },
  {
    id: 13, round: 1, team: 1,
    answer: "POWER CUT",
    aliases: ["Powercut", "Power Outage"],
    clues: ["lightning", "scissors"],
    breakdown: ["POWER", "CUT (Scissors)"],
    hint: "Every summer afternoon's least favorite surprise!",
    hostLine: "Snip snip — suddenly everyone switches on their phone flashlight!",
    fact: "Conserving electricity during hot peak afternoons lowers the risk of outages and costly diesel-generator runs."
  },
  {
    id: 14, round: 1, team: 2,
    answer: "FOSSIL FUEL",
    aliases: ["Fossil Fuels"],
    clues: ["dino_fossil", "gas_pump"],
    breakdown: ["FOSSIL", "FUEL (Gas Pump)"],
    hint: "Coal, oil, and natural gas — ancient, non-renewable energy sources.",
    hostLine: "A million-year-old clue waiting at the petrol station!",
    fact: "Fossil fuels take millions of years to form; saving energy today protects finite reserves and cuts air pollution."
  },
  {
    id: 15, round: 1, team: 3,
    answer: "BIOGAS",
    aliases: ["Bio Gas", "Gobar Gas"],
    clues: ["cow", "gas_flame"],
    breakdown: ["BIO / COW", "GAS FLAME"],
    hint: "Clean fuel made by breaking down organic waste or dung.",
    hostLine: "Moo-ving toward cleaner cooking fuel!",
    fact: "Biogas turns organic farm and canteen waste into clean cooking gas and electricity while trapping methane."
  },
  {
    id: 16, round: 1, team: 4,
    answer: "GREEN ENERGY",
    aliases: ["Clean Energy", "Green Power"],
    clues: ["green_leaf", "lightning"],
    breakdown: ["GREEN (Leaf)", "ENERGY"],
    hint: "Two-word umbrella term for clean, eco-friendly electricity!",
    hostLine: "Round 1 closer — clean, green, and worth 100 points!",
    fact: "Switching offices to green energy dramatically cuts carbon footprints while powering everything we use."
  },

  // =========================================================================
  // ROUND 2: POWER STRETCH (16 Questions · 3 images progressive · 30s)
  // =========================================================================
  {
    id: 17, round: 2, team: 1,
    answer: "SMART METER",
    aliases: ["Smart Electricity Meter"],
    clues: ["brain_glasses", "pressure_gauge", "house"],
    breakdown: ["SMART (Brain)", "METER (Gauge)", "HOME"],
    hint: "A digital device on your wall that tracks electricity use in real time.",
    hostLine: "Round 2 begins! Clues open 1 by 1 — crack it first for +100!",
    fact: "Seeing live usage on a smart meter helps households and offices spot waste and cut consumption by 5–12%."
  },
  {
    id: 18, round: 2, team: 2,
    answer: "CARBON FOOTPRINT",
    aliases: ["Carbon Foot Print"],
    clues: ["coal", "foot", "printer"],
    breakdown: ["CARBON (Coal)", "FOOT", "PRINT (Printer)"],
    hint: "The total greenhouse-gas mark left behind by your daily energy use.",
    hostLine: "Wait for picture 3 if you need it — classic visual wordplay!",
    fact: "Tracking a workplace's carbon footprint reveals the biggest leaks—typically HVAC, lighting, servers, and commute."
  },
  {
    id: 19, round: 2, team: 3,
    answer: "DAYLIGHT SAVING",
    aliases: ["Daylight Savings", "Daylight Saving Time"],
    clues: ["sun", "bulb", "piggy_bank"],
    breakdown: ["DAY (Sun)", "LIGHT (Bulb)", "SAVING (Piggy Bank)"],
    hint: "Making the most of sunshine hours so you burn less indoor light.",
    hostLine: "Three simple clues — put them in a row and save big!",
    fact: "Aligning workspaces, blinds, and schedules with natural daylight cuts artificial lighting demand dramatically."
  },
  {
    id: 20, round: 2, team: 4,
    answer: "AIR CONDITIONER",
    aliases: ["Air Conditioning", "AC"],
    clues: ["wind", "shampoo_bottle", "snowflake"],
    breakdown: ["AIR (Wind)", "CONDITIONER (Bottle)", "COOLING"],
    hint: "Keep this set to 24°C in the office — NOT 16°C!",
    hostLine: "Wait till you see picture 2 — silky, smooth, and 24 degrees!",
    fact: "Setting your AC to 24°C instead of 18°C saves roughly 6% electricity for every single degree you raise it!"
  },
  {
    id: 21, round: 2, team: 1,
    answer: "VAMPIRE POWER",
    aliases: ["Energy Vampire", "Vampire Load", "Vampire Energy"],
    clues: ["vampire", "plug", "lightning"],
    breakdown: ["VAMPIRE", "PLUG", "POWER"],
    hint: "Nicknamed after a monster — it sucks electricity while gadgets are 'off'!",
    hostLine: "Even Count Dracula doesn't drain as much as an idle office printer!",
    fact: "Vampire (standby) power from plugged-in chargers, TVs, and monitors accounts for 5–10% of total building electricity."
  },
  {
    id: 22, round: 2, team: 2,
    answer: "BEE STAR RATING",
    aliases: ["BEE 5 Star Rating", "5 Star Rating", "BEE Label"],
    clues: ["honeybee", "five_stars", "fridge"],
    breakdown: ["BEE (Bureau of Energy Efficiency)", "5-STAR", "APPLIANCE (Fridge)"],
    hint: "India's famous efficiency sticker on every new AC, fan, and fridge!",
    hostLine: "Buzz buzz! If you've ever bought a fridge in India, you've seen this!",
    fact: "India's Bureau of Energy Efficiency (BEE) 5-star fridge saves ₹1,500–₹2,500+ in power bills yearly over a 1-star model."
  },
  {
    id: 23, round: 2, team: 3,
    answer: "SOLAR WATER HEATER",
    aliases: ["Solar Geyser"],
    clues: ["sun", "water_drop", "kettle"],
    breakdown: ["SOLAR (Sun)", "WATER", "HEATER (Boiling Kettle)"],
    hint: "A rooftop tank that gives you hot showers without running an electric geyser.",
    hostLine: "Free hot water straight from the sky!",
    fact: "A solar water heater pays for itself in 3–4 years and cuts home or canteen water-heating electricity by up to 80%."
  },
  {
    id: 24, round: 2, team: 4,
    answer: "CARBON NEUTRAL",
    aliases: ["Carbon Neutrality"],
    clues: ["coal", "balance_scale", "zero_num"],
    breakdown: ["CARBON (Coal)", "NEUTRAL (Balanced Scale)", "ZERO"],
    hint: "Balancing your CO₂ emissions down to an even zero on the scale.",
    hostLine: "Perfectly balanced, as all energy budgets should be!",
    fact: "Reaching carbon neutrality starts with cutting energy use first, switching to renewables, and offsetting the rest."
  },
  {
    id: 25, round: 2, team: 1,
    answer: "GLOBAL WARMING",
    aliases: ["Climate Warming"],
    clues: ["earth", "fire", "thermometer"],
    breakdown: ["GLOBAL (Earth)", "HEAT", "WARMING (High Temp)"],
    hint: "The steady rise in Earth's average temperature — and why we conserve energy.",
    hostLine: "The mercury's climbing — can you cool this puzzle down?",
    fact: "Every single kilowatt-hour of coal electricity saved keeps roughly 0.7–0.8 kg of CO₂ out of the atmosphere."
  },
  {
    id: 26, round: 2, team: 2,
    answer: "KILOWATT-HOUR",
    aliases: ["Kilowatt Hour", "kWh"],
    clues: ["dumbbell_1kg", "question_mark", "clock_hourglass"],
    breakdown: ["KILO (1 KG)", "WATT ('What?!')", "HOUR"],
    hint: "Say the three clues out loud fast! It equals 1 unit on your power bill.",
    hostLine: "Pure visual wordplay — read the middle picture out loud with attitude!",
    fact: "One kilowatt-hour (1 kWh) equals 1 'unit' on your electricity bill — enough to run a 100W bulb for 10 hours."
  },
  {
    id: 27, round: 2, team: 3,
    answer: "STANDBY MODE",
    aliases: ["Standby Power", "Stand By"],
    clues: ["person_standing", "waving_hand", "power_off"],
    breakdown: ["STAND", "BY ('Bye!')", "MODE / POWER"],
    hint: "Read clue 1 + clue 2 together! That tiny red glowing dot on your TV or monitor.",
    hostLine: "Don't wave goodbye to 100 points — say it out loud!",
    fact: "Shutting down workstations completely instead of leaving them on standby saves 200–400 kWh per employee each year."
  },
  {
    id: 28, round: 2, team: 4,
    answer: "SLEEP MODE",
    aliases: ["PC Sleep Mode", "Laptop Sleep Mode"],
    clues: ["laptop", "pillow", "moon_stars"],
    breakdown: ["LAPTOP", "SLEEP (Pillow)", "NIGHT / MODE"],
    hint: "Better than a screensaver when you step away for a coffee break!",
    hostLine: "What every intern dreams of at 3 PM after lunch — for your laptop too!",
    fact: "Screensavers do NOT save energy! Putting an idle computer into Sleep Mode slashes its power draw by up to 95%."
  },
  {
    id: 29, round: 2, team: 1,
    answer: "COLD WATER WASH",
    aliases: ["Cold Wash"],
    clues: ["ice_cube", "water_drop", "washing_machine"],
    breakdown: ["COLD (Ice)", "WATER", "WASH"],
    hint: "A laundry setting that saves massive electricity without dirty clothes.",
    hostLine: "Chill out — even your laundry machine doesn't need a spa bath!",
    fact: "Nearly 90% of a washing machine's electricity goes purely into heating water — cold wash works great for daily loads."
  },
  {
    id: 30, round: 2, team: 2,
    answer: "SMART GRID",
    aliases: ["Smart Power Grid"],
    clues: ["brain_glasses", "lightning", "waffle_grid"],
    breakdown: ["SMART (Brain)", "POWER", "GRID"],
    hint: "The intelligent digital electricity network connecting solar, wind, and homes.",
    hostLine: "This puzzle has serious brainpower behind it!",
    fact: "Smart grids use two-way sensors and software to balance renewable supply with demand and prevent energy waste."
  },
  {
    id: 31, round: 2, team: 3,
    answer: "RENEWABLE",
    aliases: ["Renewable Energy"],
    clues: ["recycle_arrows", "new_tag", "bull"],
    breakdown: ["RE (Recycle)", "NEW", "ABLE ('Bull!')"],
    hint: "Phonetic puzzle alert! Re + New + Bull = an energy source that never runs out!",
    hostLine: "Wait for clue 3 — you're going to groan and clap at the same time!",
    fact: "Renewable energy — solar, wind, hydro, and geothermal — naturally replenishes and produces near-zero operational carbon."
  },
  {
    id: 32, round: 2, team: 4,
    answer: "DEFROST",
    aliases: ["Defrost Fridge", "Defrosting"],
    clues: ["red_x", "snowflake", "fridge"],
    breakdown: ["DE / REMOVE (×)", "FROST (Snowflake)", "FRIDGE"],
    hint: "Do this when ice builds up thick inside your freezer!",
    hostLine: "Break the ice — literally — to finish Round 2 on a high!",
    fact: "Thick frost inside a freezer acts like insulation and forces the compressor to burn up to 20% extra electricity."
  },

  // =========================================================================
  // ROUND 3: HIGH VOLTAGE (16 Qs · Q33–Q46 = 2 images · Q47–Q48 = 3 images)
  // =========================================================================
  {
    id: 33, round: 3, team: 0,
    answer: "SKYLIGHT",
    aliases: ["Sky Light"],
    clues: ["blue_sky", "bulb"],
    breakdown: ["SKY", "LIGHT"],
    hint: "A window built into the roof to let natural sunshine pour in.",
    hostLine: "Round 3 kicks off! Look straight up — the cheapest bulb in the universe!",
    fact: "Daylighting offices with windows and skylights can cut daytime artificial lighting electricity by up to 50%."
  },
  {
    id: 34, round: 3, team: 0,
    answer: "HEAT PUMP",
    aliases: ["Heatpump"],
    clues: ["fire", "bike_pump"],
    breakdown: ["HEAT (Fire)", "PUMP (Bike Pump)"],
    hint: "A super-efficient device that moves warmth instead of burning fuel.",
    hostLine: "A cheeky wordplay puzzle — don't take it literally!",
    fact: "Heat pumps transfer heat rather than generating it, making them 3–4× more efficient than standard electric heaters."
  },
  {
    id: 35, round: 3, team: 0,
    answer: "SHORT CIRCUIT",
    aliases: ["Short-Circuit"],
    clues: ["shorts", "circuit_board"],
    breakdown: ["SHORT (Shorts)", "CIRCUIT (Board)"],
    hint: "A dangerous electrical fault — wearing very casual clothes here!",
    hostLine: "High Voltage fashion pun — buzz or type fast!",
    fact: "Faulty wiring leaks power and creates fire risks; periodic electrical inspections keep buildings safe and efficient."
  },
  {
    id: 36, round: 3, team: 0,
    answer: "LOAD SHEDDING",
    aliases: ["Loadshedding"],
    clues: ["heavy_truck", "garden_shed"],
    breakdown: ["LOAD (Heavy Truck)", "SHED (Garden Shed)"],
    hint: "Planned rotating power cuts when electricity demand exceeds supply.",
    hostLine: "A heavy truck parks next to a backyard shed — what is it?!",
    fact: "Cutting peak-hour demand across offices and homes directly helps utilities avoid forced summer load shedding."
  },
  {
    id: 37, round: 3, team: 0,
    answer: "TIDAL ENERGY",
    aliases: ["Tidal Power", "Ocean Energy", "Wave Energy"],
    clues: ["ocean_wave", "lightning"],
    breakdown: ["TIDAL WAVE", "ENERGY"],
    hint: "Clean renewable electricity generated by the ocean's waves and tides!",
    hostLine: "Who's riding this clean ocean wave for +100?!",
    fact: "Tidal energy harnesses predictable ocean tides driven by the moon's gravity to generate reliable, zero-carbon power."
  },
  {
    id: 38, round: 3, team: 0,
    answer: "GREENWASHING",
    aliases: ["Green Washing", "Green Wash"],
    clues: ["green_paint", "washing_machine"],
    breakdown: ["GREEN", "WASHING"],
    hint: "When a company pretends to be eco-friendly in ads without real action!",
    hostLine: "Corporate buzzword alert — spin cycle on eco-claims!",
    fact: "Genuine sustainability backs green claims with audited kWh reductions, renewable power, and transparent metrics."
  },
  {
    id: 39, round: 3, team: 0,
    answer: "CARBON CREDIT",
    aliases: ["Carbon Credits"],
    clues: ["coal", "credit_card"],
    breakdown: ["CARBON (Coal)", "CREDIT (Card)"],
    hint: "A tradable permit equal to 1 tonne of CO₂ prevented or removed.",
    hostLine: "Swipe right on sustainability — what's the term?",
    fact: "One carbon credit represents 1 metric tonne of CO₂ avoided or removed, funding verified clean-energy projects."
  },
  {
    id: 40, round: 3, team: 0,
    answer: "CARBON SINK",
    aliases: ["Carbon Sinks"],
    clues: ["coal", "kitchen_sink"],
    breakdown: ["CARBON (Coal)", "SINK (Kitchen Sink)"],
    hint: "Forests and oceans act as these — absorbing more CO₂ than they release!",
    hostLine: "Let that sink in… literally!",
    fact: "Forests, oceans, and healthy soils act as natural carbon sinks, absorbing nearly half of human-made CO₂ emissions."
  },
  {
    id: 41, round: 3, team: 0,
    answer: "FUEL CELL",
    aliases: ["Fuel Cells", "Hydrogen Fuel Cell"],
    clues: ["gas_pump", "prison_cell"],
    breakdown: ["FUEL (Pump)", "CELL (Jail Cell)"],
    hint: "Clean tech that converts hydrogen into electricity with only water vapor as exhaust!",
    hostLine: "Lock it up — zero tailpipe smoke, only pure water!",
    fact: "Hydrogen fuel cells generate silent electricity through chemistry, releasing only pure water vapor and gentle heat."
  },
  {
    id: 42, round: 3, team: 0,
    answer: "GEOTHERMAL",
    aliases: ["Geothermal Energy", "Geothermal Power"],
    clues: ["earth", "volcano"],
    breakdown: ["GEO (Earth)", "THERMAL (Volcano Heat)"],
    hint: "Clean 24/7 renewable energy tapped from deep underground heat.",
    hostLine: "Going deep underground for this sizzling 100-pointer!",
    fact: "Geothermal plants tap Earth's natural internal heat to deliver steady, weather-independent clean power 24/7."
  },
  {
    id: 43, round: 3, team: 0,
    answer: "MOTION SENSOR",
    aliases: ["Occupancy Sensor", "Motion Sensor Light"],
    clues: ["running_person", "radar_eye"],
    breakdown: ["MOTION (Running)", "SENSOR (Radar)"],
    hint: "Auto-switches office corridor and restroom lights off when nobody's moving!",
    hostLine: "Ever waved your arms in a dark office restroom? Thank this gadget!",
    fact: "Installing motion and occupancy sensors in restrooms, corridors, and cabins cuts wasted lighting by 30–50%."
  },
  {
    id: 44, round: 3, team: 0,
    answer: "ENERGY AUDIT",
    aliases: ["Power Audit"],
    clues: ["lightning", "clipboard"],
    breakdown: ["ENERGY", "AUDIT (Checklist)"],
    hint: "A thorough inspection of a building's bills, ACs, and lights to cut waste.",
    hostLine: "Time to inspect the electrical panel — what's the term?",
    fact: "A professional energy audit inspects HVAC, motors, and lighting — typically uncovering 10–25% instant savings."
  },
  {
    id: 45, round: 3, team: 0,
    answer: "PRESSURE COOKER",
    aliases: ["Pressure Cooking"],
    clues: ["pressure_gauge", "chef"],
    breakdown: ["PRESSURE (Gauge)", "COOK (Chef)"],
    hint: "Traps steam in the kitchen to cook 3× faster — listen for the whistle!",
    hostLine: "Don't crack under pressure — wait for the third whistle!",
    fact: "Pressure cookers trap steam to cook meals up to 3× faster, saving 50–70% of cooking gas or electricity."
  },
  {
    id: 46, round: 3, team: 0,
    answer: "CONSERVE",
    aliases: ["Conserve Energy", "Conservation"],
    clues: ["traffic_cone", "tennis_serve"],
    breakdown: ["CON (Traffic Cone)", "SERVE (Tennis Serve)"],
    hint: "Our mission this week — save and protect energy!",
    hostLine: "Game, set, match — the purest visual pun of the afternoon!",
    fact: "The cheapest, cleanest unit of electricity is the one never used — engineers call it a 'negawatt'."
  },
  {
    id: 47, round: 3, team: 0, doubleVoltage: true,
    answer: "INSULATE",
    aliases: ["Insulation", "Thermal Insulation", "Home Insulation"],
    clues: ["arrow_in_box", "sneaker_shoe", "alarm_clock"],
    breakdown: ["IN (Arrow in Box)", "SHOE", "LATE (Alarm!)"],
    hint: "Read the 3 pictures out loud fast: In + Shoe + Late!",
    hostLine: "⚡ 3-CLUE FINALE TWIST! Say all three pictures out loud fast!",
    fact: "Proper wall, roof, and window insulation can slash a building's air-conditioning cooling load by 25–40%!"
  },
  {
    id: 48, round: 3, team: 0, doubleVoltage: true,
    answer: "ELECTRICITY BILL",
    aliases: ["Electric Bill", "Power Bill"],
    clues: ["lightning", "city_skyline", "receipt"],
    breakdown: ["ELECTRIC", "CITY", "BILL (Receipt)"],
    hint: "GRAND FINALE! Electric + City + Receipt — what shrinks when we save energy!",
    hostLine: "⚡ QUESTION 48 — THE GRAND FINALE! +100 / +50 / +25 to crown our champion!",
    fact: "Every light switched off, AC raised to 24°C, and PC put to sleep directly shrinks both your electricity bill and CO₂!"
  }
];
