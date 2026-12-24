// Keep background notices independent of project data, error text and credentials.
enum RunNotice: Equatable {
    case clear, approval, decision, api(String), ready, answered, stopped

    func message(english: Bool) -> String {
        switch self {
        case .clear: return ""
        case .approval: return english ? "Your plan is ready for approval." : "Plan onayını bekliyor."
        case .decision: return english ? "A decision is waiting." : "Bir karar bekliyor."
        case .api: return english ? "API approval expires in five minutes." : "API onayı beş dakika içinde sona erer."
        case .ready: return english ? "Your draft is ready for review." : "Taslağın incelemeye hazır."
        case .answered: return english ? "Your answer is ready." : "Yanıtın hazır."
        case .stopped: return english ? "Run stopped. Open Trio for details." : "Çalışma durdu. Ayrıntılar için Trio’yu aç."
        }
    }
}

struct RunAlerts {
    private var session: String?
    private var last = RunNotice.clear
    private var running = false

    // A nil result means nothing changed. Reopening history is not a new completion.
    mutating func update(id: String?, state: String, approvalToken: String?) -> RunNotice? {
        let same = id != nil && session == id
        let next: RunNotice
        if let token = approvalToken {
            next = .api(token)
        } else {
            switch state {
            case "approve": next = .approval
            case "ask": next = .decision
            case "ready" where same && (running || last == .ready): next = .ready
            case "answered" where same && (running || last == .answered): next = .answered
            case "error" where same && (running || last == .stopped): next = .stopped
            default: next = .clear
            }
        }
        let changed = next != last || (!same && next != .clear)
        session = id
        running = state == "running"
        last = next
        return changed ? next : nil
    }
}
