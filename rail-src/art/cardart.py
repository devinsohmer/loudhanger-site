from PIL import Image,ImageDraw
for n in('tee','hoodie','tote','towel','socks'):
    i=Image.new('RGB',(540,690),(250,240,220));t=Image.open(f'r-thumb-{n}.png').convert('RGB').resize((476,457));i.paste(t,(32,32));d=ImageDraw.Draw(i)
    for y,w,c in((526,400,(58,15,63)),(572,300,(150,125,150)),(610,360,(150,125,150))):d.rounded_rectangle((36,y,36+w,y+(18 if y==526 else 12)),6,fill=c)
    i.save(f'card-{n}.png')
