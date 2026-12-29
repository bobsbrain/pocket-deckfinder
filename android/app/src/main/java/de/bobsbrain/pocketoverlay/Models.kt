package de.bobsbrain.pocketoverlay

data class CardInfo(
    val q: Int,
    val de: String,
    val isTrainer: Boolean = false,
    val trainerSub: String = "",
    val hp: Int = 0,
    val stage: Int = 0,
    val inMeta: Boolean = false
)

data class MatchedOcrCard(
    val q: Int,
    val de: String,
    val score: Double,
    val isTrainer: Boolean,
    val hp: Int
)

data class OppDeckGuess(
    val name: String,
    val id: String,
    val energy: Int,
    val count: Int,
    val prob: Double
)

data class PlayedCardEntry(
    val q: Int,
    val gegIdx: Int,
    val de: String,
    val playedCount: Int,
    val avgTotal: Double,
    val maxCopies: Int,
    val probRemaining: Double,
    val expRemaining: Double,
    val exhausted: Boolean,
    val isTrainer: Boolean,
    val trainerSub: String,
    val group: Int,
    val effect: String
)

data class ThreatEntry(
    val q: Int,
    val de: String,
    val group: Int,
    val groupName: String,
    val effect: String,
    val playedCount: Int,
    val avgTotal: Double,
    val probRemaining: Double,
    val expRemaining: Double,
    val probInHand: Double = 0.0,
    val usuallyTwo: Boolean
)

data class RemainingCard(
    val q: Int,
    val de: String,
    val isTrainer: Boolean,
    val trainerSub: String,
    val hp: Int,
    val stage: Int,
    val playedCount: Int,
    val avgTotal: Double,
    val probRemaining: Double,
    val expRemaining: Double
)

data class OpponentAnalysis(
    val totalLists: Int = 0,
    val exact: Boolean = true,
    val totalPlayed: Int = 0,
    val estDeckLeft: Int = 16,
    val metaDate: String = "",
    val decks: List<OppDeckGuess> = emptyList(),
    val played: List<PlayedCardEntry> = emptyList(),
    val threats: List<ThreatEntry> = emptyList(),
    val remainingPokemon: List<RemainingCard> = emptyList(),
    val remainingTrainers: List<RemainingCard> = emptyList(),
    val exhausted: List<PlayedCardEntry> = emptyList(),
    val quickAdd: List<RemainingCard> = emptyList()
)

data class TrackerScanResult(
    val inBattle: Boolean = true,
    val isMyTurn: Boolean = false,
    val oppActiveName: String = "",
    val oppBenchNames: List<String> = emptyList(),
    val oppDiscardName: String = "",
    val playedTrainerName: String = "",
    val stadiumName: String = "",
    val oppEnergy: Int = -1,
    val newlyDetectedNames: List<String> = emptyList(),
    val statusText: String = "Kein Gegner erkannt"
)

data class MatchLogEntry(
    val id: Long,
    val timestampMs: Long,
    val deckName: String,
    val deckProb: Double,
    val energy: Int,
    val playedCards: List<String>,
    val outcome: String = "UNKNOWN"
)

data class DeckFrequencyStat(
    val deckName: String,
    val count: Int,
    val share: Double,
    val wins: Int = 0,
    val losses: Int = 0,
    val draws: Int = 0
)
