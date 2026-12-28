/* PianoCasa – budget orientativo offline.
   Queste fasce sono ipotesi di pianificazione, NON quotazioni di negozio,
   prezzi locali in tempo reale o un listino ufficiale. Le unità standard
   permettono di stimare anche una voce priva di marca o di volantino.
   Colonne: nome, sinonimi, base (g/ml/n), quantita in 1 pz, quantita in 1 conf,
   min e max orientativi in EUR per kg / L / pezzo. */
(function(root){
  'use strict';
  const F=root.PCFree;
  const DATA=`
Pane|pane fresco,pane bianco,filone,pagnotta,ciabatta grande,filoncino|g|500|500|2.4|5.2
Panino|panini,rosetta,rosette,michetta,michette,ciabattina,panino da hamburger,panini hamburger|g|80|320|3|7
Pane integrale|pane ai cereali,pane di segale|g|500|500|3.2|6
Pane in cassetta|pancarre,pan carré,pan bauletto,pane a fette,pane sandwich|g|400|400|2|5
Piadina|piadine,wrap,tortillas|g|100|330|3.8|8
Focaccia|focaccine,schiacciata|g|200|400|5|12
Grissini|grissino,grissini integrali|g|250|250|4|9
Cracker|crackers|g|250|250|4|9
Taralli|tarallini,tarallo|g|300|300|4|9
Fette biscottate|fetta biscottata|g|320|320|3.5|7
Pangrattato|pane grattugiato,pane secco grattugiato|g|250|250|2.5|6
Pasta secca|pasta,pasta corta,pasta lunga,spaghetti,spaghettini,penne,rigatoni,fusilli,farfalle,maccheroni,bucatini,linguine,mezze maniche,orecchiette,ditalini,stelline,conchiglie,pastina|g|500|500|1.2|3.6
Pasta integrale|spaghetti integrali,penne integrali,fusilli integrali|g|500|500|1.8|4
Pasta senza glutine|pasta gluten free,spaghetti senza glutine|g|400|400|4|9
Pasta fresca|tagliatelle fresche,pappardelle fresche,orecchiette fresche,trofie,scialatielli|g|250|500|4|10
Tagliatelle|pappardelle,fettuccine,pasta all uovo|g|250|500|3.5|8
Ravioli|tortellini,tortelloni,agnolotti,cappelletti,pasta ripiena|g|250|250|7|15
Gnocchi|gnocchi di patate|g|500|500|3|7
Lasagne|sfoglia lasagne,lasagne secche,cannelloni|g|500|500|2.5|6
Riso|riso arborio,riso carnaroli,riso basmati,riso parboiled,riso integrale,riso venere|g|1000|1000|2|5.5
Farina|farina 00,farina 0,farina tipo 0,farina tipo 00,farina integrale,farina di grano|g|1000|1000|0.7|2
Semola|semola rimacinata,semola di grano duro|g|1000|1000|1|2.5
Polenta|farina di mais|g|500|500|1.6|4
Cous cous|cuscus,couscous|g|500|500|3|7
Farro|farro perlato|g|500|500|3|7
Orzo|orzo perlato|g|500|500|2.5|6
Quinoa|quinoa bianca|g|300|300|6|14
Avena|fiocchi avena,fiocchi di avena,porridge|g|500|500|2.2|6
Cereali colazione|cereali,corn flakes,cornflakes,muesli,granola|g|375|375|4|10
Base pizza|impasto pizza,pasta pizza,pasta per pizza|g|400|400|3.5|7
Pasta sfoglia|pasta brise,pasta brisée,pasta frolla|g|230|230|4|9
Lievito|lievito birra,lievito di birra,lievito fresco,cubetto lievito|g|25|50|8|20
Lievito dolci|lievito per dolci,bustina lievito dolci|n|1|3|0.18|0.5
Zucchero|zucchero bianco,zucchero canna,zucchero di canna|g|1000|1000|0.9|2
Zucchero a velo|zucchero velo|g|125|125|4|9
Sale|sale fino,sale grosso,sale iodato|g|1000|1000|0.35|1.2
Biscotti|biscotto,frollini,frollino,biscotti colazione,biscotti secchi|g|350|350|4|9
Merendine|merendina,plumcake,plum cake,snack dolce|g|40|250|6|13
Cornetti|cornetto,brioche,brioches,croissant,croissants|g|60|300|5|13
Marmellata|confettura,marmellate|g|350|350|5|10
Miele|miele millefiori,miele acacia|g|500|500|8|17
Crema spalmabile|nutella,crema nocciole,crema di nocciole|g|350|350|7|15
Burro arachidi|burro di arachidi,peanut butter|g|350|350|7|15
Cacao|cacao amaro,cacao in polvere|g|250|250|9|20
Cioccolato|cioccolata,tavoletta cioccolato,cioccolato fondente,cioccolato al latte,cioccolato bianco|g|100|100|8|22
Caramelle|caramella,gommose|g|150|150|6|15
Gomme da masticare|chewing gum,chewinggum|n|1|3|0.9|2
Caffe macinato|caffe,caffè,caffe moka,caffe in polvere|g|250|250|12|29
Caffe in grani|caffe grani,chicchi caffe|g|500|1000|13|32
Capsule caffe|capsula caffe,capsule nespresso,capsule compatibili|n|1|10|0.18|0.52
Cialde caffe|cialda caffe,cialde ese|n|1|18|0.16|0.36
Caffe solubile|caffe istantaneo,nescafe|g|100|100|24|50
Te|tè,the,tisane,tisana,camomilla,infuso|n|1|20|0.10|0.30
Latte UHT|latte,latte intero,latte scremato,latte parzialmente scremato,latte lunga conservazione|ml|1000|1000|0.90|1.80
Latte fresco|latte fresco intero,latte fresco parzialmente scremato|ml|1000|1000|1.35|2.30
Latte senza lattosio|latte delattosato,zimil|ml|1000|1000|1.35|2.5
Bevanda vegetale|latte vegetale,latte soia,latte di soia,latte avena,latte di avena,latte mandorla,latte di mandorla,latte riso,latte di riso,bevanda di soia,bevanda avena|ml|1000|1000|1.4|3.2
Yogurt|yogurt bianco,yogurt intero,yogurt magro,yogurt frutta,yogurt alla frutta,yogurth|g|125|250|3|8
Yogurt greco|yogurt alla greca,yogurt greco 0,skyr|g|150|150|5|11
Kefir|kefir latte|ml|500|500|3|6
Uovo|uova,ovo,ova,uova fresche|n|1|6|0.22|0.50
Mozzarella|mozzarelle,fiordilatte,fior di latte|g|125|125|7|14
Mozzarella bufala|mozzarella di bufala|g|125|125|12|23
Burrata|burratina|g|125|125|10|19
Ricotta|ricotta vaccina,ricotta mucca|g|250|250|4|10
Stracchino|crescenza|g|165|165|8|16
Formaggio spalmabile|philadelphia,formaggio fresco spalmabile|g|200|200|8|16
Mascarpone|mascarpone fresco|g|250|250|7|14
Panna da cucina|panna cucina,panna,crema da cucina|ml|200|200|4|9
Panna fresca|panna montare,panna da montare,panna liquida|ml|250|250|5|11
Burro|burro classico,burro salato|g|250|250|8|16
Margarina|margarina vegetale|g|250|250|4|10
Parmigiano|parmigiano reggiano,parmiggiano,formaggio parmigiano|g|200|200|20|33
Grana Padano|grana,grana grattugiato|g|200|200|13|23
Pecorino|pecorino romano,pecorino sardo|g|200|200|14|25
Formaggio grattugiato|grattugiato,mix formaggi grattugiati|g|100|100|12|25
Scamorza|scamorza affumicata,caciocavallo,provola,provolone|g|250|250|9|19
Gorgonzola|gorgonzola dolce|g|150|150|10|19
Formaggio a fette|sottilette,formaggio toast,formaggini|g|200|200|8|16
Formaggio|formaggi,caciotta,taleggio,emmental,fontina,asiago,feta|g|200|200|9|22
Fiocchi latte|fiocchi di latte,cottage cheese|g|200|200|7|14
Dessert latte|budino,budini,creme dessert|g|125|250|4|12
Mela|mele,mela golden,mela fuji,mele verdi|g|180|1000|1.4|3.5
Pera|pere,pera abate|g|180|1000|1.8|4.4
Banana|banane|g|170|1000|1.3|2.8
Arancia|arance,arancia tarocco,arance da spremuta|g|200|1000|1.3|3.8
Mandarino|mandarini,clementine,clementina,mandarancio|g|100|1000|1.4|4.2
Limone|limoni|g|120|500|1.8|4
Pompelmo|pompelmi|g|350|1000|1.5|3.5
Kiwi|kiwis|g|100|500|2.5|6.5
Fragola|fragole|g|25|500|3|9
Mirtilli|mirtillo|g|5|125|10|26
Lamponi|lampone,mora,more|g|5|125|11|28
Frutti di bosco|frutti bosco|g|10|250|9|22
Uva|grappolo uva,grappolo di uva|g|500|1000|2|5
Pesca|pesche,pesche noci,nettarine|g|170|1000|2|5
Albicocca|albicocche|g|50|500|2.3|6
Prugna|prugne,susine,susina|g|70|1000|1.8|4.2
Ciliegia|ciliegie|g|10|500|4|13
Anguria|cocomero|g|3000|3000|0.65|2.3
Melone|meloni,cantalupo|g|1200|1200|1.2|3.2
Ananas|ananas fresco|g|1000|1000|1.8|4.5
Avocado|avocadi|g|200|400|3.5|8
Mango|manghi|g|400|400|3|7
Melagrana|melograno,melagrane|g|350|700|2|5
Fichi|fico|g|60|500|4|10
Cachi|caco,kaki|g|200|1000|2|4
Datteri|dattero|g|15|250|5|13
Castagne|castagna,marroni|g|20|500|4|9
Patata|patate,patata gialla|g|180|1000|0.9|2.4
Patata dolce|patate dolci,batata|g|250|1000|2|4.5
Pomodoro|pomodori,pomodori insalata,pomodoro insalata,insalataro|g|150|1000|1.8|5
Pomodorini|pomodorino,ciliegino,ciliegini,datterino,datterini|g|20|500|3|9
Zucchina|zucchine|g|200|1000|1.5|4.5
Melanzana|melanzane|g|300|1000|1.4|4
Peperone|peperoni|g|200|1000|2|5.5
Cetriolo|cetrioli|g|250|1000|1.2|3.4
Carota|carote|g|100|1000|0.9|2.4
Cipolla|cipolle,cipolla rossa,cipolla bianca|g|150|1000|1.1|3
Aglio|testa aglio,aglio fresco|g|60|150|4|12
Scalogno|scalogni|g|35|250|3|8
Porro|porri|g|250|500|2|5
Sedano|gambo sedano,costa sedano|g|500|500|1.5|4
Finocchio|finocchi|g|350|1000|1.5|4.2
Lattuga|insalata,lattuga romana,iceberg,scarola,indivia|g|350|350|2|6
Insalata in busta|insalata pronta,insalatina,misticanza,valeriana,soncino|g|150|150|4|12
Rucola|rughetta|g|100|100|6|16
Radicchio|radicchio rosso|g|250|500|2.5|6
Spinaci|spinacio,spinaci freschi|g|250|500|2.5|6
Bietola|bietole,bieta,coste|g|500|500|1.8|4.5
Cicoria|cicorie,puntarelle|g|500|500|2|5
Broccoli|broccolo,broccoletti|g|500|500|1.8|4.5
Cime di rapa|cima di rapa,rapini|g|500|500|1.8|4.8
Cavolfiore|cavolfiori|g|900|900|1.5|3.5
Cavolo|cavoli,cavolo cappuccio,verza,cavolo rosso|g|800|800|1.2|3.5
Cavolini Bruxelles|cavoletti di bruxelles,cavolini|g|300|300|3|6
Zucca|zucca gialla,zucca a pezzi|g|600|600|1.1|3.5
Funghi|fungo,champignon,funghi champignon,funghi freschi|g|250|250|3.5|8
Carciofo|carciofi|g|180|700|2.5|6
Asparagi|asparago|g|300|500|4|12
Fagiolini|fagiolino,cornetti verdi|g|250|500|3|7
Piselli freschi|piselli in baccello|g|500|500|3|8
Fave fresche|fave|g|500|500|2|5
Ravanelli|ravanello|g|200|200|2|5
Barbabietole|barbabietola,rape rosse|g|250|500|1.5|4
Zenzero|radice zenzero|g|80|100|5|12
Erbe fresche|prezzemolo,basilico,menta,rosmarino,salvia,timo,origano fresco,coriandolo|g|30|30|15|40
Frutta secca|noci,nocciole,mandorle,pistacchi,anacardi,arachidi,frutta a guscio|g|200|200|9|24
Uvetta|uva passa,uvetta sultanina|g|200|200|4|10
Semi|semi chia,semi di chia,semi lino,semi di lino,semi girasole,semi di zucca|g|200|200|6|16
Pollo|pollo intero,pollo arrosto da cuocere|g|1000|1000|3.5|8
Petto di pollo|petto pollo,fettine pollo,bocconcini pollo,straccetti pollo,pollo a fette|g|400|500|8|15
Cosce pollo|coscia pollo,cosce di pollo,fusi pollo,sovracosce,pollo cosce,ali pollo,alette|g|250|600|4|9
Tacchino|petto tacchino,fesa tacchino,tacchino a fette|g|400|500|8|16
Manzo|carne di manzo,carne bovina,bovino,bistecca,bistecche,fettine manzo,vitellone,tagliata|g|250|500|13|28
Macinato|carne macinata,macinato manzo,macinato bovino,macinato misto,tritato|g|400|500|8|16
Hamburger|hamburger manzo,hamburger bovino,burger carne|g|120|240|9|19
Vitello|carne di vitello,fettine vitello|g|300|500|17|31
Maiale|carne di maiale,lonza,arista,braciole maiale,costolette,costine|g|300|500|6|13
Salsiccia|salsicce,salamella,salamelle|g|100|400|7|14
Agnello|agnello a pezzi,carne agnello|g|400|500|13|26
Coniglio|carne coniglio|g|600|1000|9|17
Wurstel|würstel,wurstel pollo,wurstel suino,frankfurter|g|100|250|4|10
Polpette|polpette carne,polpettine|g|40|400|7|15
Spezzatino|spezzatino manzo,spezzatino vitello|g|500|500|11|22
Prosciutto cotto|cotto,prosciutto cotto affettato|g|100|150|13|30
Prosciutto crudo|crudo,prosciutto di parma,prosciutto san daniele|g|100|100|20|42
Bresaola|bresaola affettata|g|80|100|26|46
Mortadella|mortadella affettata|g|100|150|9|20
Salame|salame milano,salame napoli,salame ungherese,salame affettato|g|100|150|13|27
Speck|speck affettato|g|100|100|16|30
Pancetta|pancetta cubetti,pancetta affumicata,guanciale|g|100|150|11|24
Fesa affettata|fesa tacchino affettata,fesa di tacchino,petto tacchino affettato,arrosto di tacchino affettato|g|100|100|13|25
Salumi|affettati,salume|g|100|150|13|32
Salmone fresco|salmone,filetto salmone,taglio salmone,trancio salmone|g|200|300|14|28
Salmone affumicato|salmone affumic|g|100|100|22|48
Merluzzo|filetto merluzzo,nasello,merluzzo fresco|g|300|400|8|19
Orata|orate|g|400|400|9|20
Branzino|spigola,branzini,spigole|g|400|400|10|21
Trota|trote,trota salmonata|g|350|350|7|17
Tonno fresco|tonno filetto,trancio tonno|g|200|300|17|34
Pesce spada|spada,trancio spada|g|200|300|17|32
Sgombro fresco|sgombro,lanzardo|g|300|500|5|12
Alici|acciughe fresche,alici fresche|g|300|500|5|12
Sardine fresche|sardina,sarde fresche|g|300|500|4|10
Calamari|calamaro,seppie,seppia,totani,totano|g|400|500|10|24
Polpo|polpi|g|600|800|13|30
Gamberi|gamberetti,gambero,mazzancolle,scampi|g|250|500|12|28
Cozze|cozza,mitili|g|1000|1000|3|7
Vongole|vongola|g|500|500|10|23
Pesce fresco|pesce,filetti pesce|g|300|500|9|24
Tonno in scatola|tonno,tonno in lattina,tonno sott olio,tonno al naturale,tonno sott'olio|g|80|240|12|25
Sgombro in scatola|sgombro in lattina,sgombro sott olio|g|120|120|10|22
Sardine in scatola|sardine,sardine sott olio|g|120|120|9|20
Acciughe sott olio|alici sott olio,acciughe,alici in vasetto|g|80|80|17|38
Passata pomodoro|passata,passata di pomodoro,salsa pomodoro,salsa di pomodoro|g|700|700|1.2|3.4
Pelati|pomodori pelati,polpa pomodoro,polpa di pomodoro,pomodoro in scatola|g|400|400|1.6|4
Concentrato pomodoro|concentrato di pomodoro,doppio concentrato|g|140|140|4|10
Sugo pronto|sugo,sugo pomodoro,sugo basilico,ragu,ragù|g|350|350|3.5|9
Pesto|pesto genovese,pesto alla genovese|g|190|190|9|21
Ceci secchi|ceci secchi,ceci essiccati|g|500|500|2.5|5.5
Ceci in scatola|ceci,ceci lessati,ceci in barattolo|g|400|400|2|4.5
Fagioli secchi|fagioli secchi,borlotti secchi,cannellini secchi|g|500|500|2.5|6
Fagioli in scatola|fagioli,borlotti,cannellini,fagioli lessati,fagioli in scatola|g|400|400|2|4.5
Lenticchie secche|lenticchie,lenticchie secche,lenticchie rosse|g|500|500|2.5|6
Lenticchie in scatola|lenticchie lessate,lenticchie in barattolo|g|400|400|2|4.5
Piselli in scatola|piselli,piselli lessati,piselli in barattolo|g|400|400|2|5
Mais|mais dolce,mais in scatola,mais in lattina|g|300|300|2.5|6
Olive|olive verdi,olive nere,olive denocciolate|g|200|200|5|12
Capperi|capperi sotto sale,capperi sott aceto|g|100|100|9|20
Sottaceti|cetriolini,giardiniera,carciofini sott olio,funghi sott olio,verdure sott olio,peperoni sott olio|g|280|280|4|11
Olio extravergine|olio,olio evo,olio extra vergine,olio extravergine di oliva,olio di oliva,olio d oliva|ml|1000|1000|7|15
Olio di semi|olio semi,olio girasole,olio di girasole,olio arachide,olio di arachidi,olio mais,olio di mais|ml|1000|1000|1.7|4.5
Aceto|aceto vino,aceto mele,aceto di mele|ml|500|500|1.5|4.5
Aceto balsamico|balsamico|ml|250|250|6|18
Maionese|maionese classica|g|250|250|4|10
Ketchup|salsa ketchup|g|400|400|3|8
Senape|mostarda,salsa senape|g|200|200|5|12
Salsa barbecue|salsa bbq|g|250|250|5|12
Salsa soia|salsa di soia,soia salsa|ml|150|150|7|20
Dado brodo|dado,dadi,dado vegetale,dado carne,brodo granulare|n|1|10|0.10|0.28
Brodo pronto|brodo,brodo liquido|ml|1000|1000|1.5|3.5
Spezie|pepe,peperoncino,curry,paprika,curcuma,cannella,noce moscata,origano,aglio in polvere,erbe aromatiche secche|g|35|35|25|90
Bicarbonato|bicarbonato sodio|g|500|500|1.5|4
Amido|maizena,amido mais,amido di mais,fecola,fecola patate|g|250|250|3|7
Gelatina|colla di pesce,gelatina alimentare|g|12|12|60|180
Vanillina|vaniglia bustine,aroma vaniglia|n|1|6|0.10|0.35
Acqua|acqua naturale,acqua frizzante,acqua minerale|ml|1500|9000|0.15|0.55
Succo di frutta|succo,succhi,succo arancia,succo pesca,succo pera,nettare|ml|1000|1000|1.1|3.1
Bibita|bibite,coca cola,cola,fanta,aranciata,chinotto,gassosa,sprite,tonica|ml|1500|1500|0.9|2.5
Te freddo|tè freddo,estathe,the freddo|ml|1500|1500|0.9|2.6
Birra|birre,birra bionda|ml|330|1980|2|5.5
Vino|vino rosso,vino bianco,vino rosato|ml|750|750|3.5|12
Spumante|prosecco|ml|750|750|5|17
Sciroppo|sciroppo bevande,sciroppo menta|ml|500|500|4|10
Patatine|chips,patatine sacchetto,snack salati|g|150|150|6|16
Popcorn|pop corn|g|100|100|4|12
Snack barrette|barrette,barrette cereali,barretta,barrette proteiche|g|35|150|10|25
Gelato|gelati,vaschetta gelato|g|500|500|4.5|12
Ghiaccioli|ghiacciolo|n|1|6|0.35|0.9
Pizza surgelata|pizza,pizze surgelate,pizza margherita surgelata|g|350|350|4.5|10
Patate surgelate|patatine fritte,patate fritte,patatine surgelate|g|1000|1000|2|5
Spinaci surgelati|spinaci congelati|g|450|450|2.5|6
Piselli surgelati|piselli congelati|g|450|450|2.5|6
Verdure surgelate|verdure congelate,misto verdure surgelate,contorno surgelato|g|500|500|2.5|7
Minestrone|minestrone surgelato,zuppa surgelata|g|750|750|2|5.5
Frutti di bosco surgelati|frutti bosco surgelati|g|300|300|6|13
Pesce surgelato|filetti pesce surgelati,merluzzo surgelato,nasello surgelato|g|400|400|6|15
Bastoncini pesce|bastoncini di pesce,bastoncini merluzzo|g|300|450|6|13
Gamberi surgelati|gamberetti surgelati|g|300|300|9|21
Crocchette|crocchette patate,crocchette di patate|g|400|400|3|7
Nuggets|nuggets pollo,pollo impanato,cotolette pollo,cotolette surgelate|g|300|300|6|13
Lasagna pronta|lasagne pronte,lasagna piatto pronto|g|400|400|5|12
Piatto pronto|primo pronto,secondo pronto,risotto pronto,pasta pronta,piatti pronti|g|350|350|6|14
Zuppa pronta|zuppa,vellutata,crema verdure,zuppa legumi|g|500|500|4|9
Hummus|hummus ceci|g|200|200|7|14
Tofu|tofu naturale,tempeh,seitan|g|200|200|8|18
Burger vegetale|burger vegetali,hamburger vegetale,polpette vegetali|g|100|200|9|19
Bresaola vegetale|affettato vegetale|g|90|90|18|35
Insalata russa|insalata di riso,insalata riso pronta|g|250|250|6|13
Detergente pavimenti|sapone pavimenti,sapone per pavimenti,sapone per i pavimenti,detersivo pavimenti,detersivo per pavimenti,detergente per pavimenti,lavapavimenti|ml|1000|1000|1.5|4.5
Detersivo piatti|sapone piatti,sapone per piatti,detergente piatti,detersivo per piatti|ml|750|750|1.8|5
Detersivo lavatrice|detersivo bucato,sapone bucato,detersivo per lavatrice,detersivo liquido lavatrice,gel lavatrice|ml|1500|1500|2.5|6.5
Detersivo polvere lavatrice|detersivo lavatrice polvere,polvere bucato|g|1200|1200|3|8
Capsule lavatrice|caps lavatrice,pods lavatrice,pastiglie lavatrice|n|1|20|0.22|0.60
Ammorbidente|ammorbidente bucato|ml|1000|1000|1.6|5.5
Smacchiatore|smacchiatore bucato,additivo bucato|ml|500|500|3|9
Candeggina|varechina,ipoclorito|ml|1000|1000|0.8|2.3
Detersivo lavastoviglie|pastiglie lavastoviglie,capsule lavastoviglie,compresse lavastoviglie,tabs lavastoviglie|n|1|30|0.15|0.55
Brillantante|brillantante lavastoviglie|ml|500|500|3|8
Sale lavastoviglie|sale per lavastoviglie|g|1000|1000|0.9|2.3
Sgrassatore|sgrassatore cucina,detergente cucina|ml|750|750|2|5.5
Anticalcare|detergente bagno,spray bagno|ml|500|500|2.5|7
Detergente vetri|spray vetri,lavavetri|ml|750|750|1.8|5
Detergente wc|gel wc,disincrostante wc,detergente water|ml|750|750|2|6
Disinfettante superfici|igienizzante superfici,spray disinfettante|ml|750|750|3|8
Alcol pulizie|alcool pulizie,alcool denaturato,alcol denaturato|ml|1000|1000|2|4.5
Spugna|spugne,spugnette,spugna piatti|n|1|3|0.30|1.10
Panno pulizia|panni pulizia,panno microfibra,panni microfibra|n|1|3|0.6|2.5
Guanti pulizia|guanti gomma,guanti lavapiatti|n|1|1|1.5|4
Sacchi spazzatura|sacchetti spazzatura,sacchetti immondizia,buste spazzatura,sacchi immondizia|n|1|20|0.08|0.30
Sacchetti freezer|sacchetti congelatore,buste freezer|n|1|20|0.05|0.15
Carta igienica|rotoli carta igienica|n|1|8|0.35|0.90
Carta cucina|scottex,carta assorbente,rotoli cucina,rotolone|n|1|2|0.8|2.8
Tovaglioli|tovagliolo,tovaglioli carta|n|1|50|0.025|0.08
Fazzoletti|fazzoletti carta,pacchetti fazzoletti|n|1|10|0.12|0.35
Carta forno|carta da forno|n|1|1|1.2|3.4
Pellicola|pellicola alimentare,pellicola trasparente|n|1|1|1.2|3.8
Alluminio|carta alluminio,stagnola|n|1|1|1.4|4.2
Piatti monouso|piatti carta,piatti usa e getta|n|1|20|0.08|0.25
Bicchieri monouso|bicchieri carta,bicchieri usa e getta|n|1|25|0.06|0.20
Posate monouso|posate usa e getta|n|1|20|0.06|0.24
Deodorante ambiente|profumatore ambiente,profumo ambiente|n|1|1|1.8|6
Sacchetti raccolta|sacchi raccolta differenziata|n|1|15|0.10|0.35
Shampoo|shampoo capelli|ml|250|250|6|18
Balsamo capelli|balsamo,balsamo per capelli|ml|250|250|6|20
Bagnoschiuma|gel doccia,docciaschiuma,sapone doccia|ml|500|500|3|10
Sapone mani|sapone,detergente mani,sapone liquido,sapone per mani|ml|250|250|4|12
Saponetta|sapone solido,sapone di marsiglia|g|100|200|6|18
Detergente intimo|sapone intimo|ml|250|250|5|15
Dentifricio|pasta denti|ml|75|75|15|45
Spazzolino|spazzolino denti,spazzolini|n|1|2|1|4
Collutorio|colluttorio|ml|500|500|5|14
Filo interdentale|floss|n|1|1|1.6|5
Deodorante|deodorante ascelle,roll on,deodorante spray|n|1|1|1.7|5
Rasoio|rasoi usa e getta,lamette rasoi|n|1|4|0.8|3
Schiuma barba|gel barba,schiuma da barba|ml|200|200|7|18
Crema viso|crema da viso,crema idratante viso|ml|50|50|55|180
Crema corpo|latte corpo,crema idratante,lozione corpo|ml|250|250|8|25
Crema mani|crema per mani|ml|75|75|15|45
Crema solare|protezione solare,solare|ml|200|200|30|95
Acqua micellare|struc­cante,struccante,latte detergente|ml|400|400|6|20
Dischetti cotone|dischetti struccanti,cotone dischetti|n|1|80|0.015|0.05
Cotton fioc|bastoncini cotonati|n|1|100|0.01|0.03
Salviette umidificate|salviette,salviettine|n|1|60|0.035|0.09
Assorbenti|assorbente,assorbenti ciclo|n|1|14|0.16|0.48
Salvaslip|salva slip|n|1|30|0.06|0.20
Tamponi|tamponi interni,assorbenti interni|n|1|16|0.16|0.44
Pannolini|pannolino,pannolini bambino|n|1|28|0.18|0.48
Salviette neonato|salviette bambino,salviettine neonato|n|1|60|0.04|0.10
Omogeneizzati|omogeneizzato,pappa neonato|g|80|160|12|26
Pastina baby|pastina neonato,pastina bambini|g|300|300|4|10
Latte neonato|latte per neonati,latte infanzia,latte in polvere,latte di proseguimento|g|800|800|15|36
Crocchette cane|croccantini cane,cibo secco cane,alimento secco cane|g|1500|1500|2.5|8
Cibo umido cane|scatolette cane,bocconcini cane,cibo cane|g|400|400|3|8
Crocchette gatto|croccantini gatto,cibo secco gatto,alimento secco gatto|g|1000|1000|3.5|10
Cibo umido gatto|scatolette gatto,bocconcini gatto,cibo gatto|g|85|340|6|14
Lettiera|lettiera gatto,sabbia gatto|g|5000|5000|0.65|2.3
Snack animali|snack cane,snack gatto,biscotti cane|g|100|100|8|22
Pile|batterie stilo,batterie ministilo,pile aa,pile aaa|n|1|4|0.6|2
Lampadina|lampadine,led,lampadina led|n|1|1|1.8|6
Gorgonzola e noci|gorgonzola noci|g|150|150|13|24
Cetriolini sottaceto|cetriolini sott aceto,cetriolini in aceto|g|280|280|4|10
Pomodori secchi|pomodori essiccati,pomodori secchi sott olio|g|180|180|9|22
Funghi secchi|porcini secchi,funghi porcini secchi|g|30|30|50|150
Fagioli rossi|fagioli rossi scatola,kidney|g|400|400|2|5
Legumi misti|legumi,misto legumi,zuppa legumi secca|g|500|500|2.5|6
Soia|soia edamame,edamame|g|300|300|4|10
Pasta legumi|pasta di legumi,pasta di lenticchie,pasta di ceci|g|250|250|6|13
Farina manitoba|manitoba,farina forte|g|1000|1000|1.3|3.2
Farina senza glutine|farina gluten free,mix senza glutine|g|500|500|4|9
Pane senza glutine|panini senza glutine|g|250|250|7|14
Gallette|gallette riso,gallette di riso,gallette mais|g|130|130|4|11
Fiocchi mais|corn flakes naturali|g|375|375|4|9
Nesquik|cacao solubile,cioccolato solubile,preparato cacao latte|g|250|250|6|14
Pistacchio crema|crema pistacchio,crema al pistacchio|g|200|200|12|29
Fette torta|torta,tortine,ciambella,crostata,dolce confezionato|g|400|400|5|14
Dado gelatina|cuore di brodo|n|1|4|0.25|0.65
Panna vegetale|panna di soia,panna vegetale da cucina|ml|200|200|4|10
Formaggio senza lattosio|mozzarella senza lattosio,ricotta senza lattosio|g|125|250|8|18
Caffe decaffeinato|decaffeinato,caffe deca|g|250|250|13|31
Acqua frizzante piccola|acqua 500,acqua mezzo litro|ml|500|3000|0.2|0.7
Cipolline|cipolline fresche,cipollotti,cipollotto|g|250|250|2|5
Verza rossa|cavolo viola|g|800|800|1.4|3.5
Papaya|papaia|g|600|600|3|8
Cocco|noce cocco,cocco fresco|g|500|500|2.5|6
Frutta sciroppata|pesche sciroppate,ananas sciroppato,macedonia sciroppata|g|400|400|3|7
Pancetta affettata|pancetta arrotolata,pancetta tesa|g|100|100|13|26
Carne in scatola|simmenthal,carne in gelatina|g|90|180|11|24
Tramezzini|tramezzino,panino pronto,sandwich pronto|g|130|130|10|22
Pasta pronta fresca|pasta ripiena piatto pronto|g|350|350|7|14
Crema spalmabile salata|patè,pate olive,crema olive|g|150|150|7|18
Dressing|condimento insalata,salsa yogurt,salsa allo yogurt|ml|250|250|5|12
Acqua ossigenata|acqua ossigenata disinfettante|ml|250|250|4|10
Sapone marsiglia bucato|sapone marsiglia lavatrice|g|250|250|4|9
Detersivo delicati|detersivo lana,detersivo capi delicati|ml|1000|1000|3|7
Fogli acchiappacolore|acchiappacolore,fogli cattura colore|n|1|20|0.10|0.35
Spazzola|spazzola pulizie,spazzola piatti|n|1|1|1|4
Spazzatura umido|sacchetti umido,sacchetti compostabili|n|1|20|0.08|0.25
Panno spolvero|panni cattura polvere,swiffer panni|n|1|10|0.16|0.6
Detergente multiuso|spray multiuso,detergente universale|ml|750|750|1.8|5
Detergente legno|detergente parquet,sapone parquet|ml|1000|1000|2.5|6
Deodorante wc|tavoletta wc,tavolette wc|n|1|2|1|3
Profumo bucato|profumatore bucato,perle profumate bucato|g|200|200|12|35
Dispenser sapone|dosatore sapone|n|1|1|1.5|5
Cera capelli|gel capelli,lacca capelli|ml|150|150|10|30
Crema piedi|crema per piedi|ml|100|100|14|45
Burrocacao|balsamo labbra,stick labbra|n|1|1|1.2|4
Igienizzante mani|gel mani,gel igienizzante|ml|100|100|12|35
Elastici capelli|elastico capelli|n|1|10|0.12|0.50
Busta spesa|sacchetto spesa,shopper riutilizzabile|n|1|1|0.12|1.5
`.trim();
  const catalog=DATA.split('\n').map(line=>{
    const [label,alias,base,piece,pack,low,high]=line.split('|');
    const keys=[label,...alias.split(',')].map(F.norm);
    return {label,keys,base,piece:Number(piece),pack:Number(pack),low:Number(low),high:Number(high)};
  });
  const cleanName=s=>F.norm(F.clean(s).replace(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|gr|ml|cl|l|lt|litri|pz|pezzi)\b/gi,'').replace(/\b\d+\s*[x×]\s*$/gi,''));
  function match(name){
    const q=cleanName(name),tokens=' '+q+' ';let found=null,score=0;
    for(const entry of catalog)for(const key of entry.keys){
      if(!key||!tokens.includes(' '+key+' '))continue;
      // Exact and longer phrases outrank generic matches. E.g. "latte
      // detergente" is not dairy, "salmone affumicato" is not fresh fish.
      const n=(q===key?10000:0)+(q.startsWith(key+' ')?1000:0)+key.split(' ').length*100+key.length;
      if(n>score){score=n;found=entry;}
    }
    return found;
  }
  function explicitSize(name,base){
    const text=F.clean(name).toLowerCase().replace(/×/g,'x');
    const sizes=Array.from(text.matchAll(/\b(?:(\d{1,2})\s*x\s*)?(\d+(?:[.,]\d+)?)\s*(kg|gr|g|ml|cl|lt|l|litri|pz|pezzi)\b/g));
    if(sizes.length!==1)return null;
    const [,count,num,u]=sizes[0]; const value=Number(num.replace(',','.'))*(count?Number(count):1);
    const metric={kg:['g',1000],g:['g',1],gr:['g',1],ml:['ml',1],cl:['ml',10],l:['ml',1000],lt:['ml',1000],litri:['ml',1000],pz:['n',1],pezzi:['n',1]};
    if(metric[u][0]!==base||!(value>0)||!Number.isFinite(value)||value*metric[u][1]>100000)return null;
    return value*metric[u][1];
  }
  const metrics={g:['g',1],kg:['g',1000],ml:['ml',1],l:['ml',1000]};
  function formatSize(n,base){
    if(base==='n')return n+(n===1?' pezzo':' pezzi');
    if(n>=1000)return (n/1000).toLocaleString('it-IT',{maximumFractionDigits:2})+(base==='g'?' kg':' L');
    return n.toLocaleString('it-IT',{maximumFractionDigits:2})+(base==='g'?' g':' ml');
  }
  function factor(row){
    const unit=row.unit.toLowerCase();
    return unit==='g'||unit==='ml'?row.amount/1000:row.amount;
  }
  function priceUnit(row){
    const u=row.unit.toLowerCase();
    return u==='g'||u==='kg'?'kg':u==='ml'||u==='l'?'L':u==='conf'?'confezione':'pezzo';
  }
  const manualKey=row=>JSON.stringify([F.norm(row.name),priceUnit(row)]);
  function manualPrice(value){
    const s=typeof value==='number'?String(value):F.clean(value);
    if(!/^\d{1,5}(?:[.,]\d{1,2})?$/.test(s))return null;
    const n=Number(s.replace(',','.'));return n>0&&n<=10000?Math.round(n*100):null;
  }
  const cents=(p,n)=>Math.round(p*n*100);
  function estimate(row,manual){
    if(!row||!Number.isFinite(row.amount)||row.amount<=0||typeof row.unit!=='string')return null;
    const saved=manual?.[manualKey(row)];
    if(Number.isSafeInteger(saved)&&saved>0&&saved<=1000000){
      const cost=Math.round(saved*factor(row));
      return {cost,low:cost,high:cost,source:'manual',label:'Prezzo personalizzato',basis:(saved/100).toLocaleString('it-IT',{style:'currency',currency:'EUR'})+' / '+priceUnit(row)};
    }
    const e=match(row.name),u=row.unit.toLowerCase();
    if(e){
      let quantity,format;
      if(u==='pz'||u==='conf'){
        const size=explicitSize(row.name,e.base)??(u==='conf'?e.pack:e.piece);
        quantity=size*row.amount;
        format='1 '+(u==='conf'?'conf.':'pz')+' = '+formatSize(size,e.base);
      }else if(metrics[u]?.[0]===e.base){
        quantity=row.amount*metrics[u][1];format='in base a '+formatSize(quantity,e.base);
      }else return null; // No guessing a density or a conversion between count and weight.
      const multiplier=quantity/(e.base==='n'?1:1000);
      const low=cents(e.low,multiplier),high=cents(e.high,multiplier);
      return {cost:Math.round((low+high)/2),low,high,source:'catalog',label:e.label,basis:format};
    }
    return null; // Unknown items are never silently assigned a made-up price.
  }
  function summarize(rows,manual){
    let cost=0,low=0,high=0,covered=0;const items=[];
    for(const row of rows){
      const value=estimate(row,manual);items.push({row,value});
      if(value){cost+=value.cost;low+=value.low;high+=value.high;covered++;}
    }
    return {cost,low,high,covered,total:rows.length,items};
  }
  root.PCEstimate={catalog,match,explicitSize,estimate,summarize,manualPrice,manualKey,priceUnit};
})(typeof window==='undefined'?globalThis:window);
