// About 900 of the most used English words (base forms), which nearly every learner knows by the
// time they read a book. The book's vocabulary (bookVocab.ts) leaves them out unless asked to.

const LIST = `
a about above across act action actually add address afraid after afternoon again against age ago agree air all allow almost alone along already also always am among amount and angry animal another answer any anyone anything anyway appear apple area arm around arrive art as ask at aunt autumn away
baby back bad bag ball bank base bathroom be beach bear beautiful because become bed bedroom been before begin behind believe below best better between big bike bill bird birthday bit black blood blue board boat body book born both bottle bottom box boy brain bread break breakfast bring brother brown build building bus business busy but buy by
cake call camera can car card care careful carry case cat catch cause centre center chair chance change cheap check child children choose church city class clean clear climb clock close clothes cloud coat coffee cold colour color come common company computer continue cook cool corner correct cost could count country couple course cousin cover cry cup cut
dad dance dangerous dark date daughter day dead dear decide deep desk die different difficult dinner dirty do doctor dog door down draw dream dress drink drive drop dry during
each ear early earth easy eat egg either else end enjoy enough enter even evening event ever every everyone everything exactly example excited expensive explain eye
face fact fall family famous far farm fast fat father favourite favorite fear feel feeling few field fight fill film final finally find fine finger finish fire first fish fit floor flower fly follow food foot for forget form free fresh friend from front fruit full fun funny future
game garden get girl give glad glass go god gold good great green grey gray ground group grow guess guy
hair half hand happen happy hard hat hate have he head health hear heart heavy hello help her here high hill him his history hit hold holiday home hope horse hospital hot hotel hour house how however huge human hungry hurry hurt husband
i ice idea if ill important in inside instead interest interesting into island it its
job join juice just
keep key kid kill kind kitchen know
lady lake land language large last late later laugh law lay lead learn least leave left leg less lesson let letter lie life light like line lion list listen little live long look lose lot loud love low lucky lunch
machine mad main make man many map mark market married matter may maybe me meal mean meat meet meeting member message middle might mile milk mind minute miss mistake modern moment money month moon more morning most mother mountain mouth move movie much mum music must my
name near nearly need neighbour neighbor never new news newspaper next nice night no nobody noise none nor normal north nose not note nothing notice now number
of off offer office often oh oil ok okay old on once one only open or orange order other our out outside over own
page pain paint pair paper parent park part party pass past pay pen pencil people perfect perhaps person phone photo pick picture piece pink place plan plane plant play please pocket point police poor popular possible post potato power practice prepare present pretty price problem program programme pull push put
question quick quickly quiet quite
radio rain read ready real really reason red remember rest restaurant return rich ride right ring river road rock room round rule run
sad safe salt same sand save say school sea season seat second see seem sell send sentence serious set several shall shape share she sheep shirt shoe shop short should shout show shower shut sick side sign simple since sing sister sit size skin sky sleep slow slowly small smell smile snow so some somebody someone something sometimes son song soon sorry sound soup south space speak special spend sport spring square stand star start station stay step still stop store story street strong student study stupid such sugar summer sun supper sure surprise sweet swim
table take talk tall taste tea teach teacher team tell term test than thank thanks that the their them then there these they thing think thirsty this those though thought through throw ticket time tired to today together toilet tomorrow tonight too tooth top touch town toy train travel tree trip trouble true try turn
ugly umbrella uncle under understand until up upon us use usual usually
very view village visit voice
wait wake walk wall want war warm wash watch water way we wear weather week weekend welcome well west wet what when where whether which while white who whole whose why wide wife will win window winter wish with without woman wonderful word work world worry would write wrong
yard yeah year yellow yes yesterday yet you young your
zero
one two three four five six seven eight nine ten eleven twelve twenty hundred thousand million
monday tuesday wednesday thursday friday saturday sunday january february march april june july august september october november december
said told went gone came made took taken got saw seen knew known thought felt found gave given left kept began begun brought bought ran sat stood heard held met paid sent spent won wrote written ate eaten drank fell flew grew hung lost meant read rode rose sang slept spoke stole swam threw understood woke wore
going doing being having making taking coming getting used using gets goes does done
myself yourself himself herself itself ourselves themselves anybody nowhere somewhere everywhere anywhere
`

export const BASIC_WORDS: ReadonlySet<string> = new Set(LIST.split(/\s+/).filter(Boolean))
