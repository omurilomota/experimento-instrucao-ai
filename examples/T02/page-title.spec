task page.title {
  version 0.2

  intent {
    goal "Match the browser tab title to the page name"
  }

  acceptance {
    require TITLE-001 "Tab title matches the page name"
  }

  evidence {
    manual TITLE-001 "Compare the tab title to the page heading"
  }
}
