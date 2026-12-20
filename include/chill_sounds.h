#pragma once
// Startup tunes for the buzzer on the OpenChill board (packages/buzzer.yaml), in RTTTL.
//
// The ids are oq_chill_link::kStartupSounds ids: OpenQuatt sends the id, the controller plays the
// tune. Ids 1-9 are OpenChill's own tunes. Ids 20-27 are our own short settings of public-domain
// classics (Rossini, Grieg, Beethoven, Joplin, the Westminster quarters, Mozart). Do not add
// melodies that are still under copyright: this firmware is distributed publicly. Anyone can play
// their own melody with "Eigen melodie" on the controller's page.
//
// The KLJ-5020 is loudest around 4 kHz and 10-15 dB quieter below 3.5 kHz, so the tunes stay in
// octaves 6-7 and mostly end on B7 (3951 Hz). Short notes sound for 3/4 of their length with a
// rest behind them (for example 32d#.,64p), which keeps repeated notes apart.

#include <stdint.h>

#include "oq_chill_link_logic.h"

struct ChillTune {
  uint8_t id;
  const char* rtttl;
};

inline const ChillTune* chill_tunes(size_t& count) {
  static const ChillTune kTunes[] = {
    {1, "dansje:d=16,o=7,b=140:32d#.,64p,16f#.,32p,32d#.,64p,16g#.,32p,32a#.,64p,4b"},  // dansje
    {2, "oqchill:d=16,o=7,b=140:32b6.,64p,32d#.,64p,16d#.,32p,32b6.,64p,32c#.,64p,32f#.,64p,32f#.,64p,4b"},  // oq chill
    {3, "zigzag:d=16,o=7,b=140:32e.,64p,32g#.,64p,32f#.,64p,32a#.,64p,32g#.,64p,16b.,32p,16p,32a#.,64p,4b"},  // zigzag
    {4, "bovenin:d=16,o=7,b=140:32g#.,64p,16b.,32p,32a#.,64p,32g#.,64p,16f#.,32p,32g#.,64p,4b"},  // bovenin
    {5, "schommel:d=16,o=7,b=140:24e.,48p,48c#.,96p,24f#.,48p,48d#.,96p,24g#.,48p,48e.,96p,24a#.,48p,48f#.,96p,4b"},  // schommel
    {6, "raketje:d=16,o=7,b=140:24b6,24c#,24d#,24e,24f#,24g#,24a#,16b.,32p,32g#.,64p,4b"},  // raketje
    {7, "pingpong:d=16,o=7,b=140:32b6.,64p,32b.,64p,32d#.,64p,32b.,64p,32f#.,64p,32b.,64p,32a#.,64p,4b"},  // pingpong
    {8, "trillertje:d=16,o=7,b=140:32a#,32b,32a#,32b,16p,32e.,64p,16f#.,32p,32g#.,64p,4b"},  // trillertje
    {9, "vraagantwoord:d=16,o=7,b=140:32f#.,64p,32d#.,64p,16e.,32p,16p,32g#.,64p,32a#.,64p,4b"},  // vraag en antwoord
    {20, "tell:d=16,o=7,b=150:32d.,64p,32d.,64p,16d.,32p,32d.,64p,32d.,64p,16d.,32p,32d.,64p,32d.,64p,16g.,32p,16a.,32p,4b"},  // wilhelm tell
    {21, "bergkoning:d=16,o=7,b=210:16b6.,32p,16c#.,32p,16d.,32p,16e.,32p,16f#.,32p,16d.,32p,8f#.,16p,16f.,32p,16c#.,32p,8f.,16p,16e.,32p,16c.,32p,8e.,16p,16b6.,32p,16c#.,32p,16d.,32p,16e.,32p,16f#.,32p,16d.,32p,16f#.,32p,4b"},  // bergkoning
    {22, "ode:d=16,o=7,b=160:16g#.,32p,16g#.,32p,16a.,32p,16b.,32p,16b.,32p,16a.,32p,16g#.,32p,16f#.,32p,16e.,32p,16e.,32p,16f#.,32p,16g#.,32p,8g#,16p,32f#.,64p,4f#"},  // ode an die freude
    {23, "entertainer:d=16,o=7,b=130:32a6.,64p,32a#6.,64p,32b6.,64p,16g.,32p,32b6.,64p,16g.,32p,32b6.,64p,4g,8p,16p,32g.,64p,32a.,64p,32a#.,64p,32b.,64p,32g.,64p,32a.,64p,16b.,32p,32f#.,64p,16a.,32p,4g"},  // the entertainer
    {24, "westminster:d=16,o=7,b=180:4b,4g,4a,4d.,8p,8p,4d,4a,4b,2g"},  // westminster
    {25, "nachtmusik:d=16,o=7,b=150:8e.,16p,16b6.,32p,8e.,16p,16b6.,32p,16e.,32p,16b6.,32p,16e.,32p,16g#.,32p,2b"},  // kleine nachtmusik
    {26, "elise:d=16,o=7,b=120:32b.,64p,32a#.,64p,32b.,64p,32a#.,64p,32b.,64p,32f#.,64p,32a.,64p,32g.,64p,4e"},  // fur elise
    {27, "turca:d=16,o=7,b=140:32a#6.,64p,32g#6.,64p,32g6.,64p,32g#6.,64p,16b6.,32p,8p,32c#.,64p,32b6.,64p,32a#6.,64p,32b6.,64p,16d#.,32p,8p,32e.,64p,32d#.,64p,32d.,64p,32d#.,64p,32a#.,64p,32g#.,64p,32g.,64p,32g#.,64p,32a#.,64p,32g#.,64p,32g.,64p,32g#.,64p,4b"},  // alla turca
  };
  count = sizeof(kTunes) / sizeof(kTunes[0]);
  return kTunes;
}

// The tune for a sound id, or nullptr for off, the custom melody or an id without a tune.
inline const char* chill_tune(uint8_t id) {
  size_t count = 0;
  const ChillTune* tunes = chill_tunes(count);
  for (size_t i = 0; i < count; i++) {
    if (tunes[i].id == id) return tunes[i].rtttl;
  }
  return nullptr;
}

// The sound a controller ends up with for an id from OpenQuatt: an id it has no tune for
// (from a newer OpenQuatt) becomes the default tune.
inline uint8_t chill_sound_supported(uint8_t id) {
  if (id == oq_chill_link::kStartupSoundOff || id == oq_chill_link::kStartupSoundCustom) return id;
  return chill_tune(id) != nullptr ? id : oq_chill_link::kStartupSoundDefault;
}
