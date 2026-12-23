task navigation.filters {
  version 0.2

  intent {
    goal "Keep navigation when a delayed filter update finishes"
  }

  acceptance {
    require NAV-001 "A delayed filter update does not undo navigation"
  }

  evidence {
    manual NAV-001 "Navigate away while a filter update is pending; confirm the destination stays active"
  }
}
