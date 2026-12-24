import AppKit
let folder=URL(fileURLWithPath:CommandLine.arguments[1])
for size in [16,32,128,256,512]{
 for scale in [1,2]{
  let n=size*scale
  let rep=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:n,pixelsHigh:n,bitsPerSample:8,samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:rep)
  let c=NSGraphicsContext.current!.cgContext
  c.scaleBy(x:CGFloat(n)/1024,y:CGFloat(n)/1024)
  let box=NSBezierPath(roundedRect:NSRect(x:83,y:83,width:858,height:858),xRadius:203,yRadius:203)
  NSGradient(starting:NSColor(srgbRed:0.055,green:0.185,blue:0.16,alpha:1),ending:NSColor(srgbRed:0.13,green:0.33,blue:0.27,alpha:1))!.draw(in:box,angle:90)
  c.translateBy(x:512,y:507)
  let ink=[NSColor(srgbRed:0.76,green:0.94,blue:0.73,alpha:1),NSColor(srgbRed:1,green:0.71,blue:0.49,alpha:1),NSColor(srgbRed:0.6,green:0.78,blue:1,alpha:1)]
  for i in 0..<3{
   c.saveGState()
   c.rotate(by:CGFloat(i)*CGFloat.pi*2/3)
   ink[i].setStroke()
   let loop=NSBezierPath(ovalIn:NSRect(x:-137,y:-51,width:274,height:326))
   loop.lineWidth=77;loop.stroke()
   c.restoreGState()
  }
  NSGraphicsContext.restoreGraphicsState()
  let filename="icon_\(size)x\(size)"+(scale==1 ? "" : "@2x")+".png"
  try rep.representation(using:.png,properties:[:])!.write(to:folder.appendingPathComponent(filename))
 }
}
