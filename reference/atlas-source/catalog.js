export const systems = {
 skeletal:['骨与牙','#c8b693'],connective:['结缔组织','#afbfa7'],muscular:['肌肉','#af6b60'],nervous:['神经','#cfaa4e'],integumentary:['体被','#c79d80'],arterial:['动脉','#be6056'],venous:['静脉','#638398'],cardiac:['心脏','#a66365'],lymphatic:['淋巴','#7c9870'],respiratory:['呼吸','#b98986'],digestive:['消化','#af8967'],urinary:['泌尿','#a18076'],reproductive:['生殖','#b0889b'],endocrine:['内分泌','#ac9770'],sensory:['感觉器','#8598a7'],pregnancy:['妊娠相关','#b292a8']
};
export const combos = {
 overview:['全身骨架与主要浅肌', ['skeletal','connective']],
 skin:['完整体表',null],muscle:['去除体表',null],muscles:['肌肉',['muscular']],muscleBone:['肌肉与骨',['muscular','skeletal']],bones:['骨与关节',['skeletal','connective']],viscera:['内脏',['digestive','urinary','respiratory','cardiac','reproductive','endocrine']],nerves:['神经',['nervous']],vessels:['心血管',['arterial','venous','cardiac']]
};
export const regions = [
 ['颅面',['mandible','right parietal bone','brain']],['颈部',['fifth cervical vertebra','thyroid cartilage','thyroid gland']],['右肩',['right scapula','right clavicle','right humerus']],['胸部',['sternum','heart']],['腹部',['stomach','liver']],['盆部',['urinary bladder','uterus','prostate']],['右肘',['olecranon of right ulna','head of right radius']],['右腕',['right scaphoid','right lunate','right scaphoid bone']],['右髋',['right hip bone','head of right femur','right hip joint']],['右膝',['right patella','medial meniscus of right knee joint','right knee joint']],['右踝',['right talus','right calcaneus']],['右足',['right first metatarsal bone','first metatarsal bone of right foot','right cuboid bone']]
];
export const topicsBySystem={skeletal:['骨骼','关节'],connective:['关节','肌肉'],muscular:['肌肉'],nervous:['神经'],integumentary:['体被'],arterial:['心血管'],venous:['心血管'],cardiac:['心血管'],lymphatic:['淋巴'],respiratory:['呼吸'],digestive:['消化'],urinary:['泌尿'],reproductive:['生殖'],pregnancy:['生殖'],endocrine:['内分泌'],sensory:['感觉器']};
export const sourceLinks=[
 ['局部解剖 · 按解剖区域进入大学实验课','https://anatomy.ttuhscep.edu/anatomytables/'],['体表标志 · 头颈、躯干与四肢','https://anatomy.ttuhscep.edu/surface/index.html'],['局部间隙与毗邻 · 分区对照表','https://anatomy.ttuhscep.edu/anatomytables/topogr.html'],['国际解剖学术语 · FIPAT','https://ifaa.net/committees/anatomical-terminology-fipat/fipat-ifaa-terminologies/']
];
export const organGroups={
 'liver':'肝脏','right lung':'右肺','left lung':'左肺','heart':'心脏','brain':'脑','cerebellum':'小脑','spinal cord':'脊髓','skull':'颅骨','vertebral column':'脊柱','pancreas':'胰腺','small intestine':'小肠','large intestine':'大肠','right eyeball':'右眼球','left eyeball':'左眼球','left foot':'左足','right foot':'右足'
};
