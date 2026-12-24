import Cocoa
import WebKit
import UserNotifications

final class Trio: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate {
    var window: NSWindow!
    var view: WKWebView!
    let process = Process(), inbox = Pipe(), outbox = Pipe(), reader = DispatchQueue(label:"trio.read")
    let root = Bundle.main.resourceURL!
    var closing = false
    var running = false
    var english = (try? String(contentsOfFile:NSHomeDirectory()+"/Library/Application Support/Trio/Language",encoding:.utf8)) == "en"
    var wake: NSObjectProtocol?
    var lastAttention = ""
    let errors=Pipe()
    let diagnostics=DispatchQueue(label:"trio.errors")
    var logURL: URL { URL(fileURLWithPath:NSHomeDirectory()).appendingPathComponent("Library/Application Support/Trio/Diagnostics.log") }
    var alertsOn: Bool {UserDefaults.standard.bool(forKey:"TrioAlerts")}
    @objc func toggleAlerts(){
        if alertsOn {
            UserDefaults.standard.set(false,forKey:"TrioAlerts")
            UNUserNotificationCenter.current().removeAllPendingNotificationRequests()
            updateMenu()
        }else{
            UNUserNotificationCenter.current().requestAuthorization(options:[.alert]) { allowed,_ in
                DispatchQueue.main.async{
                    UserDefaults.standard.set(allowed,forKey:"TrioAlerts")
                    self.updateMenu()
                    if !allowed {self.error(self.english ? "Allow Trio alerts in System Settings → Notifications." : "Sistem Ayarları → Bildirimler bölümünde Trio’ya izin ver.")}
                }
            }
        }
    }
    @objc func openLog(){
        if FileManager.default.fileExists(atPath:logURL.path) {NSWorkspace.shared.open(logURL)}
        else{error(english ? "No local errors recorded." : "Kaydedilmiş yerel hata yok.")}
    }
    // Keep only fixed event categories and internal source locations, never raw stderr.
    func log(_ raw:String){
        let patterns=["TypeError","SyntaxError","RangeError","ReferenceError","ERR_","EACCES","EPERM","ENOENT","ENOSPC","SQLITE","uncaught","exit status"]
        if raw.contains("ExperimentalWarning") || raw.contains("--trace-warnings") {return}
        let tag=patterns.first(where:raw.contains) ?? "process diagnostic"
        let rx=#"\b(main|activity|api-client|conversation|files|hybrid|memory|pipeline|providers|verify|web|worktrees)\.mjs:\d+(?::\d+)?"#
        let location=raw.range(of:rx,options:.regularExpression).map{String(raw[$0])} ?? ""
        let line=ISO8601DateFormatter().string(from:Date())+" "+tag+" "+location+"\n"
        let fd=Darwin.open(logURL.path,O_WRONLY|O_CREAT|O_APPEND|O_NOFOLLOW,0o600)
        guard fd>=0 else{return}
        let f=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
        if (try? f.seekToEnd()) ?? 0 > 128000 {try? f.truncate(atOffset:0)}
        try? f.write(contentsOf:Data(line.utf8))
    }
    func attention(_ msg:[String:Any]){
        let run=msg["run"] as? [String:Any], state=run?["state"] as? String ?? ""
        let pending=(msg["hybrid"] as? [String:Any])?["pending"] as? [String:Any]
        let working=running && pending == nil
        if working && wake == nil {
            wake=ProcessInfo.processInfo.beginActivity(options:[.idleSystemSleepDisabled], reason:"Trio is processing a request")
        }else if !working,let token=wake {ProcessInfo.processInfo.endActivity(token);wake=nil}
        let text = pending != nil ? (english ? "API approval expires in five minutes." : "API onayı beş dakika içinde sona erer.") :
            state=="approve" ? (english ? "Your plan is ready for approval." : "Plan onayını bekliyor.") :
            state=="ask" ? (english ? "A decision is waiting." : "Bir karar bekliyor.") : ""
        let key=text.isEmpty ? "" : (run?["id"] as? String ?? "")+text+(pending?["token"] as? String ?? "")
        guard lastAttention != key else{return}
        lastAttention=key
        NSApp.dockTile.badgeLabel=text.isEmpty ? nil : "!"
        if alertsOn {
            UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers:["trio.wait"])
        }
        if !text.isEmpty && (!NSApp.isActive || !window.isKeyWindow) {
            NSApp.requestUserAttention(.informationalRequest)
            if alertsOn {
                let n=UNMutableNotificationContent()
                n.title="Trio";n.body=text
                UNUserNotificationCenter.current().add(UNNotificationRequest(identifier:"trio.wait",content:n,trigger:nil),withCompletionHandler:nil)
            }
        }
    }
    func updateMenu() {
        let menu=NSMenu(), application=NSMenuItem(), edit=NSMenuItem()
        menu.addItem(application); menu.addItem(edit)
        let main=NSMenu(), editing=NSMenu(title:english ? "Edit" : "Düzen")
        let alerts=main.addItem(withTitle:english ? "Approval notifications" : "Onay bildirimleri",action:#selector(toggleAlerts),keyEquivalent:"")
        alerts.target=self;alerts.state=alertsOn ? .on : .off
        main.addItem(withTitle:english ? "Open diagnostics log" : "Tanılama kaydını aç",action:#selector(openLog),keyEquivalent:"").target=self
        main.addItem(.separator())
        main.addItem(withTitle:english ? "Hide Trio" : "Trio’yu gizle", action:#selector(NSApplication.hide(_:)),keyEquivalent:"h")
        main.addItem(withTitle:english ? "Quit Trio" : "Trio’dan çık", action:#selector(NSApplication.terminate(_:)),keyEquivalent:"q")
        for (tr,en,sel,key) in [("Geri al","Undo","undo:","z"),("Yinele","Redo","redo:","Z"),("Kes","Cut","cut:","x"),("Kopyala","Copy","copy:","c"),("Yapıştır","Paste","paste:","v"),("Tümünü seç","Select All","selectAll:","a"),("Pencereyi kapat","Close Window","performClose:","w")] {
            editing.addItem(withTitle:english ? en : tr,action:NSSelectorFromString(sel),keyEquivalent:key)
        }
        application.submenu=main;edit.submenu=editing;NSApp.mainMenu=menu
    }
    func applicationDidFinishLaunching(_ note: Notification) {
        updateMenu()
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.userContentController.add(self,name:"trio")
        view=WKWebView(frame:.zero,configuration:config)
        view.navigationDelegate=self
        view.allowsMagnification=false
        let size=NSScreen.main?.visibleFrame.size ?? NSSize(width:1250,height:850)
        let width=min(1280,max(940,size.width-70)),height=min(850,max(660,size.height-55))
        window=NSWindow(contentRect:NSRect(x:0,y:0,width:width,height:height),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
        window.title="Trio"
        window.minSize=NSSize(width:930,height:640)
        window.isReleasedWhenClosed=false
        window.setFrameAutosaveName("TrioWorkspace")
        window.contentView=view
        window.center()
        window.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps:true)
        if !launch() { return }
        view.loadFileURL(root.appendingPathComponent("ui/index.html"),allowingReadAccessTo:root.appendingPathComponent("ui"))
    }
    func error(_ message:String){
        let alert=NSAlert();alert.messageText="Trio";alert.informativeText=message;alert.runModal()
    }
    func launch()->Bool {
        let nodes=["/opt/homebrew/bin/node","/usr/local/bin/node","/Applications/ChatGPT.app/Contents/Resources/node"]
        guard let node=nodes.first(where:FileManager.default.isExecutableFile(atPath:)) else {
            error(english ? "Node.js 22 or later is required." : "Node.js 22 veya üzeri gerekli.");return false
        }
        process.executableURL=URL(fileURLWithPath:node)
        process.arguments=[root.appendingPathComponent("main.mjs").path]
        process.currentDirectoryURL=root
        process.environment=["HOME":NSHomeDirectory(),"PATH":"/usr/bin:/bin:/usr/sbin:/sbin:/opt/homebrew/bin:/usr/local/bin","TMPDIR":NSTemporaryDirectory(),"LANG":"en_US.UTF-8","USER":NSUserName()]
        process.standardInput=inbox;process.standardOutput=outbox
        process.standardError=errors
        diagnostics.async{ [weak self] in
            guard let self=self else{return}
            while true {
                let data=self.errors.fileHandleForReading.availableData
                if data.isEmpty{break}
                for line in String(decoding:data,as:UTF8.self).split(separator:"\n").prefix(12) {self.log(String(line))}
            }
        }
        process.terminationHandler={ [weak self] _ in
            DispatchQueue.main.async { if let self=self, !self.closing { self.log("exit status");self.error(self.english ? "The local process stopped. You can reopen your saved session." : "Yerel işlem sonlandı. Kaydedilen çalışmayı yeniden açabilirsin."); NSApp.terminate(nil) } }
        }
        do {try process.run()} catch {self.error(error.localizedDescription);return false}
        reader.async { [weak self] in
            guard let self=self else{return}
            var line=Data()
            while true{
                let bytes=self.outbox.fileHandleForReading.availableData
                if bytes.isEmpty { break }
                line.append(bytes)
                while let index=line.firstIndex(of:10){
                    let packet=Data(line[..<index])
                    line.removeSubrange(...index)
                    if let msg=try? JSONSerialization.jsonObject(with:packet) as? [String:Any] {
                        DispatchQueue.main.async {
                            if msg["kind"] as? String=="state" {
                                self.running=(msg["run"] as? [String:Any])?["state"] as? String=="running"
                                self.attention(msg)
                                let newLanguage = msg["lang"] as? String == "en"
                                if self.english != newLanguage { self.english=newLanguage; self.updateMenu() }
                            }
                            self.view.callAsyncJavaScript("window.receive(message)",arguments:["message":msg],in:nil,in:.page,completionHandler:nil)
                        }
                    }
                }
            }
        }
        return true
    }
    func send(_ msg:[String:Any]){
        guard process.isRunning, var data=try? JSONSerialization.data(withJSONObject:msg) else{return}
        data.append(10)
        try? inbox.fileHandleForWriting.write(contentsOf:data)
    }
    // Keep the credential out of the web view, session history and process arguments.
    func importClaudeKey(){
        let alert=NSAlert()
        alert.messageText=english ? "Connect Claude API" : "Claude API’yi bağla"
        alert.informativeText=english
          ? "Paste the dedicated developer key. Trio saves it in a private file on this Mac and clears the clipboard if it still contains this key. Saving a key never enables spending."
          : "Trio’ya özel geliştirici anahtarını yapıştır. Trio anahtarı bu Mac’te sana özel bir dosyaya kaydeder. Anahtar hâlâ panodaysa panoyu temizler. Kaydetmek harcama izni vermez."
        let field=NSSecureTextField(frame:NSRect(x:0,y:0,width:330,height:26))
        field.placeholderString="Anthropic API key"
        field.setAccessibilityLabel("Anthropic API key")
        alert.accessoryView=field
        alert.addButton(withTitle:english ? "Save key" : "Anahtarı kaydet")
        alert.addButton(withTitle:english ? "Cancel" : "Vazgeç")
        alert.window.initialFirstResponder=field
        alert.beginSheetModal(for:window){ response in
            defer {field.stringValue=""}
            guard response == .alertFirstButtonReturn, !self.running else{return}
            let key=field.stringValue.trimmingCharacters(in:.whitespacesAndNewlines)
            guard key.range(of:"^sk-ant-(?!admin)[a-zA-Z0-9_-]{25,512}$", options:.regularExpression) != nil else{
                self.error(self.english ? "Enter a Claude developer key." : "Claude geliştirici anahtarını gir.");return
            }
            let folder=URL(fileURLWithPath:NSHomeDirectory()).appendingPathComponent("Library/Application Support/Trio")
            let file=folder.appendingPathComponent(".env.claude-"+UUID().uuidString)
            let fd=Darwin.open(file.path,O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW,0o600)
            guard fd >= 0 else{self.error(self.english ? "Cannot create a private file." : "Özel dosya oluşturulamadı.");return}
            let handle=FileHandle(fileDescriptor:fd,closeOnDealloc:true)
            do {
                try handle.write(contentsOf:Data(("ANTHROPIC_API_KEY="+key+"\n").utf8))
                try handle.close()
            }catch{
                try? FileManager.default.removeItem(at:file)
                self.error(self.english ? "Could not save the key." : "Anahtar kaydedilemedi.");return
            }
            let board=NSPasteboard.general
            if board.string(forType:.string)==key {board.clearContents()}
            self.send(["action":"apiFile","value":["id":"claude","file":file.path]])
        }
    }
    func userContentController(_ controller: WKUserContentController,didReceive message:WKScriptMessage){
        guard message.frameInfo.isMainFrame,message.frameInfo.request.url?.isFileURL==true,let msg=message.body as? [String:Any],let action=msg["action"] as? String else{return}
        if action=="choose" {
            let picker=NSOpenPanel()
            picker.canChooseDirectories=true;picker.canChooseFiles=false;picker.allowsMultipleSelection=false
            picker.prompt=english ? "Choose project" : "Projeyi seç"
            picker.message=english ? "Select the project folder you want to work on." : "Yalnızca üzerinde çalışacağın proje klasörünü seç."
            picker.beginSheetModal(for:window){ answer in if answer == .OK,let path=picker.url?.path {self.send(["action":"pick","value":path])} }
        }else if action=="copyText" {
            if let text=msg["value"] as? String, text.utf8.count<=1100000{
                NSPasteboard.general.clearContents()
                NSPasteboard.general.setString(text,forType:.string)
            }
        }else if action=="importClaudeKey" {
            if !running {importClaudeKey()}
        }else if action=="chooseApiFile" {
            guard !running,let id=msg["value"] as? String,["codex","claude"].contains(id) else{return}
            let picker=NSOpenPanel()
            picker.canChooseDirectories=false;picker.canChooseFiles=true;picker.allowsMultipleSelection=false
            picker.showsHiddenFiles=true
            picker.prompt=english ? "Use private file" : "Özel dosyayı kullan"
            let variable = id=="codex" ? "OPENAI_API_KEY" : "ANTHROPIC_API_KEY"
            picker.message=(english ? "Choose your private environment file containing " : "Özel ayar dosyasını seç · ")+variable
            picker.beginSheetModal(for:window){ answer in
                if answer == .OK,let path=picker.url?.path {self.send(["action":"apiFile","value":["id":id,"file":path]])}
            }
        }else if action=="visit" {
            let sites=["grok":"https://grok.com/dashboard","claude":"https://claude.ai/settings/usage","codex":"https://chatgpt.com/codex/settings/usage"]
            if let id=msg["value"] as? String,let link=sites[id],let url=URL(string:link){NSWorkspace.shared.open(url)}
        }else if action != "pick" && action != "apiFile" {send(msg)}
    }
    func webView(_ webView:WKWebView,decidePolicyFor navigationAction:WKNavigationAction,decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        decisionHandler(navigationAction.request.url?.standardizedFileURL==root.appendingPathComponent("ui/index.html").standardizedFileURL ? .allow:.cancel)
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ app:NSApplication)->Bool{true}
    func applicationWillTerminate(_ notification:Notification){
        if let token=wake {ProcessInfo.processInfo.endActivity(token);wake=nil}
        closing=true;try? inbox.fileHandleForWriting.close()
    }
}
let app=NSApplication.shared, delegate=Trio()
app.setActivationPolicy(.regular)
app.delegate=delegate
app.run()
