package cn.cuc.edu.class11.config;

import cn.cuc.edu.class11.entity.User;
import cn.cuc.edu.class11.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;

    @Override
    public void run(String... args) throws Exception {
        User admin = userRepository.findByUserId("admin").orElse(null);
        if (admin == null) {
            admin = new User();
            admin.setUserId("admin");
            admin.setPassword("admin123");
            System.out.println("默认管理员账号已创建: 用户ID=admin, 密码=admin123");
        } else {
            System.out.println("管理员账号已存在，更新信息...");
        }
        admin.setNickname("管理员");
        admin.setBio("系统管理员，负责用户管理");
        admin.setRelationStage("initial");
        userRepository.save(admin);
    }
}